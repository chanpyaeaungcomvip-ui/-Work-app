const db = require('../config/database');
const { toInt, parsePage } = require('../utils/sqlSafe');
const { createNotification, notifyCustomers } = require('../utils/notify');
const { getScopedCustomerIds, denyIfCannotManage, isSuperAdmin } = require('../services/adminScope');

const CUSTOMER_IMPORTANT = ['deposit', 'withdrawal', 'reward', 'level', 'info'];

async function listNotifications(req, res) {
  try {
    const isCustomer = req.user.role === 'customer';
    const result = await db.query(
      `SELECT * FROM notifications
       WHERE user_id = $1
         AND ($2::boolean IS FALSE OR type = ANY($3::text[]))
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id, isCustomer, CUSTOMER_IMPORTANT]
    );
    const unread = await db.query(
      `SELECT COUNT(*)::int AS count FROM notifications
       WHERE user_id = $1 AND is_read = FALSE
         AND ($2::boolean IS FALSE OR type = ANY($3::text[]))`,
      [req.user.id, isCustomer, CUSTOMER_IMPORTANT]
    );
    res.json({ data: result.rows, unread: unread.rows[0].count });
  } catch (err) {
    console.error('List notifications error:', err);
    res.status(500).json({ message: 'Failed to fetch notifications' });
  }
}

async function markRead(req, res) {
  try {
    const result = await db.query(
      `UPDATE notifications SET is_read = TRUE
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [toInt(req.params.id), req.user.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Mark notification error:', err);
    res.status(500).json({ message: 'Failed to update notification' });
  }
}

async function markAllRead(req, res) {
  try {
    await db.query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`, [
      req.user.id,
    ]);
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    console.error('Mark all notifications error:', err);
    res.status(500).json({ message: 'Failed to update notifications' });
  }
}

async function adminSendNotification(req, res) {
  try {
    const title = String(req.body.title || '').trim().slice(0, 200);
    const message = String(req.body.message || '').trim().slice(0, 2000);
    const audience = String(req.body.audience || 'one') === 'all' ? 'all' : 'one';
    if (!title || !message) {
      return res.status(400).json({ message: 'Title and message are required' });
    }

    if (audience === 'all') {
      const scoped = await getScopedCustomerIds(req);
      if (scoped !== null && !scoped.length) {
        return res.status(400).json({ message: 'No customers in your team' });
      }
      const sent = await notifyCustomers({
        title,
        message,
        userIds: scoped,
        senderId: req.user.id,
      });
      return res.json({ message: `Sent to ${sent} user${sent === 1 ? '' : 's'}`, sent, audience: 'all' });
    }

    const userId = toInt(req.body.user_id);
    if (!userId) {
      return res.status(400).json({ message: 'Select a user' });
    }
    if (await denyIfCannotManage(req, res, userId)) return;
    const user = await db.query(
      `SELECT id, name, username, uid, role FROM users WHERE id = $1`,
      [userId]
    );
    if (!user.rows[0] || user.rows[0].role !== 'customer') {
      return res.status(404).json({ message: 'Customer not found' });
    }
    await createNotification({
      userId,
      title,
      message,
      type: 'info',
      relatedType: 'admin',
      relatedId: req.user.id,
    });
    res.json({
      message: `Sent to ${user.rows[0].name || user.rows[0].username}`,
      sent: 1,
      audience: 'one',
      user: user.rows[0],
    });
  } catch (err) {
    console.error('Admin send notification error:', err);
    res.status(500).json({ message: 'Failed to send notification' });
  }
}

async function adminListSent(req, res) {
  try {
    const superAdmin = isSuperAdmin(req.user);
    const { page, limit, offset } = parsePage(req.query, 20);
    const grouped = `
       SELECT
         n.title,
         n.message,
         date_trunc('second', n.created_at) AS sent_at,
         COUNT(*)::int AS sent_count,
         MIN(u.name) AS sample_name,
         MIN(u.username) AS sample_username,
         MIN(u.uid) AS sample_uid
       FROM notifications n
       JOIN users u ON u.id = n.user_id
       WHERE n.related_type = 'admin'
         AND ($1::boolean IS TRUE OR n.related_id = $2)
       GROUP BY n.title, n.message, date_trunc('second', n.created_at)
    `;
    const countRes = await db.query(`SELECT COUNT(*)::int AS n FROM (${grouped}) g`, [
      superAdmin,
      req.user.id,
    ]);
    const result = await db.query(
      `${grouped}
       ORDER BY sent_at DESC
       LIMIT $3 OFFSET $4`,
      [superAdmin, req.user.id, limit, offset]
    );
    res.json({ data: result.rows, total: countRes.rows[0]?.n || 0, page, limit });
  } catch (err) {
    console.error('Admin list sent notifications error:', err);
    res.status(500).json({ message: 'Failed to load sent notifications' });
  }
}

module.exports = {
  listNotifications,
  markRead,
  markAllRead,
  adminSendNotification,
  adminListSent,
};
