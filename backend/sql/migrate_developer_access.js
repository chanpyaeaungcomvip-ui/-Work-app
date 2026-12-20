require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const db = require('../config/database');

async function run() {
  const sql = fs.readFileSync(path.join(__dirname, 'migrate_developer_access.sql'), 'utf8');
  await db.query(sql);
  console.log('developer access migration OK');
}

if (require.main === module) {
  run()
    .then(() => db.pool.end())
    .catch(async (err) => {
      console.error(err);
      try {
        await db.pool.end();
      } catch {
        /* ignore */
      }
      process.exit(1);
    });
}

module.exports = { run };
