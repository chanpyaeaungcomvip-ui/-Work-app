/**
 * Usage (from backend/): npm run backup
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { createBackup } = require('../services/backupService');

createBackup()
  .then((info) => {
    console.log(`Backup ${info.id}`);
    console.log(`Uploads: ${info.upload_files} files · tables: ${info.table_count}`);
    if (!info.database_sql) console.log(`SQL dump skipped: ${info.database_note}`);
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
