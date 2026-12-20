require('dotenv').config();
const fs = require('fs');
const path = require('path');
const db = require('../config/database');

async function main() {
  // Enum add must often run alone / committed before use
  try {
    await db.query(`ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'approved'`);
    console.log('Enum approved OK');
  } catch (err) {
    console.log('Enum step:', err.message);
  }

  const sql = fs.readFileSync(path.join(__dirname, 'migrate_requirements.sql'), 'utf8');
  // Skip the DO block / ALTER TYPE already handled
  const rest = sql
    .split('\n')
    .filter((line) => !line.includes('ALTER TYPE order_status'))
    .join('\n')
    .replace(/DO \$\$ BEGIN[\s\S]*?END \$\$;/m, '');

  await db.query(rest);
  console.log('Migration applied OK');
  await db.pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await db.pool.end();
  process.exit(1);
});
