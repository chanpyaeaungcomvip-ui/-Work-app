const db = require('../config/database');
const { publishAdminAlert } = require('./adminEvents');

async function createNotification({ userId, title, message, type = 'info', relatedType = null, relatedId = null, client = null }) {
  if (!userId) return null;
  const runner = client || db;
  const result = await runner.query(
    `INSERT INTO notifications (user_id, title, message, type, related_type, related_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [userId, title, message, type, relatedType, relatedId]
  );
  return result.rows[0];
}

async function notifyAdmins({ title, message, type = 'info', relatedType = null, relatedId = null, client = null }) {
  if (type === 'deposit' || type === 'withdrawal') {
    publishAdminAlert({ kind: type, name: message || title });
  }
  const runner = client || db;
  const admins = await runner.query(`SELECT id FROM users WHERE role IN ('admin', 'staff')`);
  for (const admin of admins.rows) {
    await createNotification({
      userId: admin.id,
      title,
      message,
      type,
      relatedType,
      relatedId,
      client,
    });
  }
}

async function notifyCustomers({ title, message, userIds = null, senderId = null, client = null }) {
  const runner = client || db;
  const params = [title, message, 'info', 'admin', senderId];
  let sql = `
    INSERT INTO notifications (user_id, title, message, type, related_type, related_id)
    SELECT id, $1, $2, $3, $4, $5
    FROM users
    WHERE role = 'customer'
  `;
  if (userIds) {
    params.push(userIds);
    sql += ` AND id = ANY($6::int[])`;
  }
  sql += ' RETURNING id';
  const result = await runner.query(sql, params);
  return result.rowCount;
}

module.exports = { createNotification, notifyAdmins, notifyCustomers };
