require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../config/database');
const { ensureSixDigitInviteCodes } = require('../utils/inviteCode');

async function main() {
  const n = await ensureSixDigitInviteCodes(db);
  await db.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_invite_code_unique
    ON users (invite_code)
    WHERE invite_code IS NOT NULL AND invite_code <> ''
  `);
  console.log(`Invite codes normalized to 6 digits (${n} updated)`);
  await db.pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await db.pool.end();
  process.exit(1);
});
