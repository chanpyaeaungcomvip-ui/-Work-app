require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const db = require('../config/database');

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, 'migrate_used_invite_code.sql'), 'utf8');
  await db.query(sql);
  console.log('used_invite_code migration OK');
  await db.pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await db.pool.end();
  process.exit(1);
});
