ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_staff_id INTEGER REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_users_parent_staff_id
  ON users (parent_staff_id)
  WHERE parent_staff_id IS NOT NULL;
