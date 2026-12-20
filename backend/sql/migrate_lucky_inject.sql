-- Admin can inject a Lucky Gift onto a user's next task
CREATE TABLE IF NOT EXISTS lucky_gift_injections (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reward_name VARCHAR(150) NOT NULL DEFAULT 'Lucky Gift',
  reward_amount NUMERIC(18,2) NOT NULL CHECK (reward_amount >= 0),
  commission_rate NUMERIC(7,4) NOT NULL DEFAULT 0.05
    CHECK (commission_rate >= 0 AND commission_rate <= 1),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'used', 'cancelled')),
  note TEXT,
  injected_by INTEGER REFERENCES users(id),
  used_task_id INTEGER REFERENCES tasks(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_lucky_inject_pending
  ON lucky_gift_injections (user_id, status)
  WHERE status = 'pending';
