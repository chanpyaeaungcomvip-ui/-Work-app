require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const db = require('../config/database');

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, 'migrate_user_uid.sql'), 'utf8');
  await db.query(sql);
  const check = await db.query(
    `SELECT MIN(uid) AS min_uid, MAX(uid) AS max_uid, COUNT(*)::int AS n FROM users`
  );
  console.log('user uid migration OK', check.rows[0]);
  await db.pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await db.pool.end();
  process.exit(1);
});
