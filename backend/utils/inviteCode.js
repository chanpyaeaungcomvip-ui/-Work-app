/** 6-digit numeric invite code (100000–999999) */

function isSixDigitInvite(code) {
  return /^\d{6}$/.test(String(code || ''));
}

function randomSixDigit() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function generateUniqueInviteCode(client, excludeUserId = null) {
  for (let i = 0; i < 30; i++) {
    const code = randomSixDigit();
    const params = [code];
    let sql = `SELECT id FROM users WHERE invite_code = $1`;
    if (excludeUserId) {
      params.push(excludeUserId);
      sql += ` AND id <> $2`;
    }
    const exists = await client.query(`${sql} LIMIT 1`, params);
    if (!exists.rows.length) return code;
  }
  // Fallback: time-based last 6 digits
  return String(Date.now()).slice(-6);
}

async function ensureSixDigitInviteCodes(client) {
  const rows = await client.query(
    `SELECT id FROM users
     WHERE role IN ('customer', 'staff')
       AND (invite_code IS NULL OR invite_code = '' OR invite_code !~ '^[0-9]{6}$')`
  );
  for (const row of rows.rows) {
    const code = await generateUniqueInviteCode(client, row.id);
    await client.query(`UPDATE users SET invite_code = $1 WHERE id = $2`, [code, row.id]);
  }
  return rows.rows.length;
}

module.exports = {
  isSixDigitInvite,
  randomSixDigit,
  generateUniqueInviteCode,
  ensureSixDigitInviteCodes,
};
