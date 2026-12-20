-- After Lucky Gift: user must top up to required amount before next tasks
CREATE TABLE IF NOT EXISTS lucky_gift_holds (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  required_amount NUMERIC(18,2) NOT NULL CHECK (required_amount > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'cleared', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cleared_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_gift_holds_user_pending
  ON lucky_gift_holds (user_id, status)
  WHERE status = 'pending';
