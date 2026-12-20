const db = require('../config/database');
const { getScopedCustomerIds, pushScope, denyIfCannotManage } = require('../services/adminScope');
const { parsePage, pushLike } = require('../utils/sqlSafe');
const { publishAdminAlert } = require('../utils/adminEvents');

async function getOrCreateThread(client, customerId) {
  const existing = await client.query(
    `SELECT * FROM chat_threads WHERE customer_id = $1`,
    [customerId]
  );
  if (existing.rows[0]) return existing.rows[0];
  const created = await client.query(
    `INSERT INTO chat_threads (customer_id) VALUES ($1) RETURNING *`,
    [customerId]
  );
  return created.rows[0];
}

async function loadMessages(client, threadId, visibleAfter) {
  const cutoffClause = visibleAfter ? 'AND m.created_at > $2' : '';
  const params = visibleAfter ? [threadId, visibleAfter] : [threadId];
  const messages = await client.query(
    `SELECT m.*, u.name AS sender_name
     FROM chat_messages m
     JOIN users u ON u.id = m.sender_id
     WHERE m.thread_id = $1 ${cutoffClause}
     ORDER BY m.created_at ASC
     LIMIT 200`,
    params
  );
  return messages.rows;
}

async function refreshThreadPreview(client, threadId) {
  await client.query(
    `UPDATE chat_threads t
     SET last_message_at = COALESCE(
       (SELECT MAX(created_at) FROM chat_messages m WHERE m.thread_id = t.id),
       t.created_at
     )
     WHERE t.id = $1`,
    [threadId]
  );
}

async function customerGetMessages(req, res) {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const thread = await getOrCreateThread(client, req.user.id);
    await client.query(
      `UPDATE chat_messages
       SET read_at = NOW()
       WHERE thread_id = $1
         AND sender_role IN ('admin', 'staff')
         AND read_at IS NULL`,
      [thread.id]
    );
    // Keep pre-close messages hidden from the customer even if the thread is reopened.
    const data = await loadMessages(client, thread.id, thread.closed_at);
    await client.query('COMMIT');
    res.json({ thread, data });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Customer chat load error:', err);
    res.status(500).json({ message: 'Failed to load chat' });
  } finally {
    client.release();
  }
}

async function customerSendMessage(req, res) {
  const { body, image_url } = req.body;
  if (!body?.trim() && !image_url) {
    return res.status(400).json({ message: 'Message or image required' });
  }
  if (image_url && String(image_url).length > 2_500_000) {
    return res.status(400).json({ message: 'Image too large' });
  }

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const thread = await getOrCreateThread(client, req.user.id);
    const msg = await client.query(
      `INSERT INTO chat_messages (thread_id, sender_id, sender_role, body, image_url)
       VALUES ($1,$2,'customer',$3,$4)
       RETURNING *`,
      [thread.id, req.user.id, body?.trim() || null, image_url || null]
    );
    await client.query(
      `UPDATE chat_threads SET last_message_at = NOW(), status = 'open' WHERE id = $1`,
      [thread.id]
    );
    await client.query('COMMIT');
    publishAdminAlert({
      kind: 'chat',
      name: req.user.name || req.user.username || '',
    });
    res.status(201).json(msg.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Customer chat send error:', err);
    res.status(500).json({ message: 'Failed to send message' });
  } finally {
    client.release();
  }
}

async function purgeOldClosedThreads(client = db) {
  await client.query(
    `DELETE FROM chat_threads
     WHERE status = 'closed'
       AND closed_at IS NOT NULL
       AND closed_at < NOW() - INTERVAL '3 days'`
  );
}

async function adminListThreads(req, res) {
  try {
    await purgeOldClosedThreads();
    const params = [];
    const conditions = [];
    const view = String(req.query.view || 'open').toLowerCase() === 'closed' ? 'closed' : 'open';
    pushScope(conditions, params, 't.customer_id', await getScopedCustomerIds(req));
    pushLike(conditions, params, ['u.name', 'u.email', 'u.username'], req.query.search);
    if (view === 'closed') {
      conditions.push(`t.status = 'closed'`);
      conditions.push(`t.closed_at >= NOW() - INTERVAL '3 days'`);
    } else {
      conditions.push(`COALESCE(t.status, 'open') <> 'closed'`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { page, limit, offset } = parsePage(req.query, 30);
    const countRes = await db.query(
      `SELECT COUNT(*)::int AS n
       FROM chat_threads t
       JOIN users u ON u.id = t.customer_id
       ${where}`,
      params
    );
    const result = await db.query(
      `SELECT t.*,
              u.name AS customer_name,
              u.email AS customer_email,
              u.username AS customer_username,
              u.account_status AS customer_status,
              (
                SELECT COALESCE(
                  m.body,
                  CASE WHEN m.image_url IS NOT NULL THEN '[Photo]' END
                )
                FROM chat_messages m
                WHERE m.thread_id = t.id
                ORDER BY m.created_at DESC LIMIT 1
              ) AS last_body,
              (
                SELECT COUNT(*)::int FROM chat_messages m
                WHERE m.thread_id = t.id
                  AND m.sender_role = 'customer'
                  AND m.read_at IS NULL
              ) AS unread_from_customer,
              (
                SELECT m.id FROM chat_messages m
                WHERE m.thread_id = t.id
                  AND m.sender_role = 'customer'
                ORDER BY m.id DESC
                LIMIT 1
              ) AS last_customer_message_id
       FROM chat_threads t
       JOIN users u ON u.id = t.customer_id
       ${where}
       ORDER BY t.last_message_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    res.json({ data: result.rows, total: countRes.rows[0]?.n || 0, page, limit, view });
  } catch (err) {
    console.error('Admin chat threads error:', err);
    res.status(500).json({ message: 'Failed to load chat threads' });
  }
}

async function adminGetThread(req, res) {
  try {
    const thread = await db.query(
      `SELECT t.*, u.name AS customer_name, u.email AS customer_email,
              u.username AS customer_username, u.account_status AS customer_status
       FROM chat_threads t
       JOIN users u ON u.id = t.customer_id
       WHERE t.id = $1`,
      [req.params.id]
    );
    if (!thread.rows[0]) return res.status(404).json({ message: 'Thread not found' });
    if (await denyIfCannotManage(req, res, thread.rows[0].customer_id)) return;

    await db.query(
      `UPDATE chat_messages
       SET read_at = NOW()
       WHERE thread_id = $1
         AND sender_role = 'customer'
         AND read_at IS NULL`,
      [req.params.id]
    );

    const messages = await db.query(
      `SELECT m.*, u.name AS sender_name
       FROM chat_messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.thread_id = $1
       ORDER BY m.created_at ASC`,
      [req.params.id]
    );
    res.json({ thread: thread.rows[0], data: messages.rows });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load thread' });
  }
}

async function adminReply(req, res) {
  const { body, image_url } = req.body;
  if (!body?.trim() && !image_url) {
    return res.status(400).json({ message: 'Reply text or image required' });
  }

  try {
    const thread = await db.query(`SELECT * FROM chat_threads WHERE id = $1`, [req.params.id]);
    if (!thread.rows[0]) return res.status(404).json({ message: 'Thread not found' });
    if (await denyIfCannotManage(req, res, thread.rows[0].customer_id)) return;

    const msg = await db.query(
      `INSERT INTO chat_messages (thread_id, sender_id, sender_role, body, image_url)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING *`,
      [
        req.params.id,
        req.user.id,
        req.user.role === 'staff' ? 'staff' : 'admin',
        body?.trim() || null,
        image_url || null,
      ]
    );
    await db.query(
      `UPDATE chat_threads
       SET last_message_at = NOW(), status = 'open'
       WHERE id = $1`,
      [req.params.id]
    );
    res.status(201).json(msg.rows[0]);
  } catch (err) {
    console.error('Admin reply error:', err);
    res.status(500).json({ message: 'Failed to send reply' });
  }
}

async function adminDeleteMessage(req, res) {
  try {
    const found = await db.query(
      `SELECT m.*, t.customer_id
       FROM chat_messages m
       JOIN chat_threads t ON t.id = m.thread_id
       WHERE m.id = $1 AND m.thread_id = $2`,
      [req.params.messageId, req.params.id]
    );
    if (!found.rows[0]) return res.status(404).json({ message: 'Message not found' });
    if (await denyIfCannotManage(req, res, found.rows[0].customer_id)) return;

    await db.query(`DELETE FROM chat_messages WHERE id = $1`, [req.params.messageId]);
    await refreshThreadPreview(db, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete message error:', err);
    res.status(500).json({ message: 'Failed to delete message' });
  }
}

async function adminDeleteThread(req, res) {
  try {
    const thread = await db.query(`SELECT * FROM chat_threads WHERE id = $1`, [req.params.id]);
    if (!thread.rows[0]) return res.status(404).json({ message: 'Thread not found' });
    if (await denyIfCannotManage(req, res, thread.rows[0].customer_id)) return;

    await db.query(
      `UPDATE chat_threads
       SET status = 'closed', closed_at = NOW()
       WHERE id = $1`,
      [req.params.id]
    );
    res.json({ ok: true, closed: true });
  } catch (err) {
    console.error('Admin delete thread error:', err);
    res.status(500).json({ message: 'Failed to delete chat' });
  }
}

module.exports = {
  customerGetMessages,
  customerSendMessage,
  adminListThreads,
  adminGetThread,
  adminReply,
  adminDeleteMessage,
  adminDeleteThread,
};
