/**
 * Ensures a super-admin developer account exists.
 * Does not reset the password if the account is already there.
 *
 * Usage: npm run seed:developer
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { generateUniqueInviteCode } = require('../utils/inviteCode');

const EMAIL = 'developer@taskshop.com';
const USERNAME = 'developer';
const NAME = 'Developer';
const PHONE = 'dev-admin';
const INITIAL_PASSWORD = process.env.DEVELOPER_PASSWORD;

async function main() {
  const existing = await db.query(
    `SELECT id, email, username, role, account_status FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [EMAIL]
  );

  if (existing.rows[0]) {
    await db.query(
      `UPDATE users
       SET role = 'admin',
           account_status = 'active',
           is_developer = TRUE,
           username = COALESCE(NULLIF(username, ''), $2),
           name = COALESCE(NULLIF(name, ''), $3)
       WHERE id = $1`,
      [existing.rows[0].id, USERNAME, NAME]
    );
    await db.query(`INSERT INTO wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [
      existing.rows[0].id,
    ]);
    console.log(`Developer admin kept: ${EMAIL} (id ${existing.rows[0].id}). Password unchanged.`);
    await db.pool.end();
    return;
  }

  if (!INITIAL_PASSWORD) {
    throw new Error('Set DEVELOPER_PASSWORD before creating the developer account.');
  }

  const hashed = await bcrypt.hash(INITIAL_PASSWORD, 12);
  const result = await db.query(
    `INSERT INTO users (name, email, username, phone, password, role, account_status, is_developer)
     VALUES ($1, $2, $3, $4, $5, 'admin', 'active', TRUE)
     RETURNING id, email, username, role`,
    [NAME, EMAIL, USERNAME, PHONE, hashed]
  );
  const user = result.rows[0];
  await db.query(`INSERT INTO wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [user.id]);

  try {
    const code = await generateUniqueInviteCode(db);
    await db.query(`UPDATE users SET invite_code = $1 WHERE id = $2`, [code, user.id]);
  } catch {
    /* invite_code column may be missing on very old DBs */
  }

  console.log(`Developer admin created: ${EMAIL}`);
  await db.pool.end();
}

main().catch(async (err) => {
  console.error(err);
  try {
    await db.pool.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
