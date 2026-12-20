-- Commission rules, Lucky Gift, Live Chat

CREATE TABLE IF NOT EXISTS commission_rules (
  id SERIAL PRIMARY KEY,
  rule_name VARCHAR(150) NOT NULL DEFAULT 'Default',
  base_amount NUMERIC(18,2) NOT NULL DEFAULT 50
    CHECK (base_amount >= 0),
  commission_rate NUMERIC(7,4) NOT NULL DEFAULT 0.025
    CHECK (commission_rate >= 0 AND commission_rate <= 1),
  daily_task_limit INTEGER NOT NULL DEFAULT 30
    CHECK (daily_task_limit BETWEEN 1 AND 100),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_by INTEGER REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS task_campaigns (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  daily_limit INTEGER NOT NULL DEFAULT 30,
  starts_at DATE,
  ends_at DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS task_reward_rules (
  id SERIAL PRIMARY KEY,
  campaign_id INTEGER REFERENCES task_campaigns(id) ON DELETE SET NULL,
  reward_name VARCHAR(150) NOT NULL DEFAULT 'Lucky Gift',
  task_number INTEGER NOT NULL CHECK (task_number BETWEEN 1 AND 100),
  reward_amount NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (reward_amount >= 0),
  commission_rate NUMERIC(7,4) NOT NULL DEFAULT 0.05
    CHECK (commission_rate >= 0 AND commission_rate <= 1),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reward_records (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  task_id INTEGER REFERENCES tasks(id),
  reward_rule_id INTEGER REFERENCES task_reward_rules(id),
  reward_name VARCHAR(150) NOT NULL,
  task_number INTEGER NOT NULL,
  reward_amount NUMERIC(18,2) NOT NULL,
  commission_rate NUMERIC(7,4) NOT NULL,
  earned_amount NUMERIC(18,2) NOT NULL,
  reward_date DATE NOT NULL DEFAULT CURRENT_DATE,
  idempotency_key VARCHAR(120) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_reward_once_per_day
  ON reward_records (user_id, reward_date, task_number);

CREATE TABLE IF NOT EXISTS chat_threads (
  id SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id SERIAL PRIMARY KEY,
  thread_id INTEGER NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id),
  sender_role VARCHAR(20) NOT NULL,
  body TEXT,
  image_url TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_thread ON chat_messages (thread_id, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_messages_unread
  ON chat_messages (thread_id, sender_role)
  WHERE read_at IS NULL;

-- Seed default active commission rule + lucky gift #21
INSERT INTO commission_rules (rule_name, base_amount, commission_rate, daily_task_limit, is_active)
SELECT 'Default Commission', 50, 0.025, 30, TRUE
WHERE NOT EXISTS (SELECT 1 FROM commission_rules WHERE is_active = TRUE);

INSERT INTO task_campaigns (name, daily_limit, is_active)
SELECT 'Daily Campaign', 30, TRUE
WHERE NOT EXISTS (SELECT 1 FROM task_campaigns WHERE is_active = TRUE);

INSERT INTO task_reward_rules (campaign_id, reward_name, task_number, reward_amount, commission_rate, is_active)
SELECT c.id, 'Lucky Gift', 21, 10, 0.05, FALSE
FROM task_campaigns c
WHERE c.is_active = TRUE
  AND NOT EXISTS (SELECT 1 FROM task_reward_rules)
LIMIT 1;
