const db = require('../config/database');

const THROTTLE_MS = 20 * 1000;
const lastWrite = new Map();

async function touchLastSeen(userId) {
  const id = Number(userId);
  if (!id) return;
  const now = Date.now();
  if (now - (lastWrite.get(id) || 0) < THROTTLE_MS) return;
  lastWrite.set(id, now);
  try {
    await db.query(`UPDATE users SET last_seen_at = NOW() WHERE id = $1`, [id]);
  } catch (err) {
    lastWrite.delete(id);
    if (!/last_seen_at/.test(String(err.message || ''))) {
      console.error('touchLastSeen:', err.message);
    }
  }
}

module.exports = { touchLastSeen };
