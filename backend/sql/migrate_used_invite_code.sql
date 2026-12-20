ALTER TABLE users ADD COLUMN IF NOT EXISTS used_invite_code VARCHAR(40);

UPDATE users u
SET used_invite_code = inv.invite_code
FROM users inv
WHERE u.invited_by = inv.id
  AND (u.used_invite_code IS NULL OR u.used_invite_code = '')
  AND inv.invite_code IS NOT NULL
  AND inv.invite_code <> '';

CREATE INDEX IF NOT EXISTS idx_users_used_invite_code
  ON users (used_invite_code)
  WHERE used_invite_code IS NOT NULL AND used_invite_code <> '';
