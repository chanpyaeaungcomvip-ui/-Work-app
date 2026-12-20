require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const db = require('../config/database');

async function main() {
  const dups = await db.query(
    `SELECT user_id, COUNT(*)::int AS n
     FROM deposit_requests WHERE status = 'pending'
     GROUP BY user_id HAVING COUNT(*) > 1`
  );
  for (const row of dups.rows) {
    await db.query(
      `UPDATE deposit_requests SET status = 'rejected',
         admin_note = COALESCE(admin_note, 'Auto-closed extra pending request'),
         updated_at = CURRENT_TIMESTAMP
       WHERE id IN (
         SELECT id FROM deposit_requests
         WHERE user_id = $1 AND status = 'pending'
         ORDER BY created_at DESC
         OFFSET 1
       )`,
      [row.user_id]
    );
  }
  const wDups = await db.query(
    `SELECT user_id, COUNT(*)::int AS n
     FROM withdrawal_requests WHERE status = 'pending'
     GROUP BY user_id HAVING COUNT(*) > 1`
  );
  for (const row of wDups.rows) {
    await db.query(
      `UPDATE withdrawal_requests SET status = 'rejected',
         admin_note = COALESCE(admin_note, 'Auto-closed extra pending request'),
         updated_at = CURRENT_TIMESTAMP
       WHERE id IN (
         SELECT id FROM withdrawal_requests
         WHERE user_id = $1 AND status = 'pending'
         ORDER BY created_at DESC
         OFFSET 1
       )`,
      [row.user_id]
    );
  }
  const sql = fs.readFileSync(path.join(__dirname, 'migrate_one_pending_request.sql'), 'utf8');
  await db.query(sql);
  console.log('one pending request index OK');
  await db.pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await db.pool.end();
  process.exit(1);
});
