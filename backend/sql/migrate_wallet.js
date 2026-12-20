require('dotenv').config();
const fs = require('fs');
const path = require('path');
const db = require('../config/database');

async function main() {
  try {
    await db.query(`ALTER TYPE task_status ADD VALUE IF NOT EXISTS 'cancelled'`);
    console.log('task_status cancelled OK');
  } catch (err) {
    console.log('enum:', err.message);
  }

  const sql = fs.readFileSync(path.join(__dirname, 'migrate_wallet_platform.sql'), 'utf8');
  const rest = sql
    .replace(/DO \$\$ BEGIN[\s\S]*?ALTER TYPE task_status[\s\S]*?END \$\$;/m, '')
    .replace(/ALTER TYPE task_status ADD VALUE IF NOT EXISTS 'cancelled';?/g, '');

  await db.query(rest);
  console.log('Wallet platform migration OK');
  await db.pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await db.pool.end();
  process.exit(1);
});
