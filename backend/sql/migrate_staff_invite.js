require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../config/database');
const { ensureSixDigitInviteCodes } = require('../utils/inviteCode');

async function main() {
  const n = await ensureSixDigitInviteCodes(db);
  console.log(`staff/customer invite codes ensured (${n} updated)`);
  await db.pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await db.pool.end();
  process.exit(1);
});
