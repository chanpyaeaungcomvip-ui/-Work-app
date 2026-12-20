-- TaskShop Wallet + Commission + Level platform migration
-- Extends existing Neon schema (keep users, orders, tasks, notifications)

DO $$ BEGIN
  ALTER TYPE task_status ADD VALUE IF NOT EXISTS 'cancelled';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE users ADD COLUMN IF NOT EXISTS account_status VARCHAR(20) NOT NULL DEFAULT 'active';
ALTER TABLE users ADD COLUMN IF NOT EXISTS level_id INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(30);

CREATE TABLE IF NOT EXISTS levels (
  id SERIAL PRIMARY KEY,
  code VARCHAR(30) UNIQUE NOT NULL,
  name VARCHAR(50) NOT NULL,
  commission_rate NUMERIC(6,4) NOT NULL,
  min_completed_tasks INTEGER NOT NULL DEFAULT 0,
  min_total_commission NUMERIC(14,2) NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO levels (code, name, commission_rate, min_completed_tasks, min_total_commission, sort_order, description)
VALUES
  ('bronze', 'Bronze', 0.0100, 0, 0, 1, 'Starting level'),
  ('silver', 'Silver', 0.0150, 30, 20000, 2, 'Complete 30 tasks and earn 20,000 Ks commission'),
  ('gold', 'Gold', 0.0200, 100, 100000, 3, 'Complete 100 tasks and earn 100,000 Ks commission'),
  ('platinum', 'Platinum', 0.0250, 300, 500000, 4, 'Complete 300 tasks and earn 500,000 Ks commission')
ON CONFLICT (code) DO NOTHING;

UPDATE users u
SET level_id = (SELECT id FROM levels WHERE code = 'bronze')
WHERE level_id IS NULL AND role = 'customer';

DO $$ BEGIN
  ALTER TABLE users
    ADD CONSTRAINT users_level_id_fkey
    FOREIGN KEY (level_id) REFERENCES levels(id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS wallets (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  available_balance NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (available_balance >= 0),
  frozen_balance NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (frozen_balance >= 0),
  total_commission NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_commission >= 0),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id SERIAL PRIMARY KEY,
  wallet_id INTEGER NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL,
  direction VARCHAR(10) NOT NULL CHECK (direction IN ('credit', 'debit', 'freeze', 'unfreeze')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  available_before NUMERIC(14,2) NOT NULL,
  available_after NUMERIC(14,2) NOT NULL,
  frozen_before NUMERIC(14,2) NOT NULL,
  frozen_after NUMERIC(14,2) NOT NULL,
  reference_type VARCHAR(40),
  reference_id INTEGER,
  idempotency_key VARCHAR(100) UNIQUE,
  note TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON wallet_transactions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS bank_accounts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bank_name VARCHAR(100) NOT NULL,
  account_holder VARCHAR(150) NOT NULL,
  account_number VARCHAR(80) NOT NULL,
  account_number_masked VARCHAR(80) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS deposit_requests (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  payment_method VARCHAR(60) NOT NULL,
  transaction_reference VARCHAR(120),
  receipt_url TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note TEXT,
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bank_account_id INTEGER NOT NULL REFERENCES bank_accounts(id),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  fee NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (fee >= 0),
  net_amount NUMERIC(14,2) NOT NULL CHECK (net_amount >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note TEXT,
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS commission_records (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  level_id INTEGER REFERENCES levels(id),
  base_amount NUMERIC(14,2) NOT NULL,
  commission_rate NUMERIC(6,4) NOT NULL,
  earned_amount NUMERIC(14,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  idempotency_key VARCHAR(100) UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS daily_task_counters (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_date DATE NOT NULL,
  completed_count INTEGER NOT NULL DEFAULT 0 CHECK (completed_count >= 0),
  daily_limit INTEGER NOT NULL DEFAULT 30,
  UNIQUE (user_id, task_date)
);

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS customer_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS task_no INTEGER;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS commission_rate NUMERIC(6,4);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS commission_amount NUMERIC(14,2);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS base_amount NUMERIC(14,2);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(100);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_idempotency ON tasks(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tasks_customer_status ON tasks(customer_id, status);

CREATE TABLE IF NOT EXISTS company_rules (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(80) UNIQUE NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'general',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  effective_from DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO company_rules (slug, title, body, category)
VALUES
  ('daily-task-limit', 'Daily Task Limit', 'Each customer may complete up to 30 order tasks per day. The limit resets at midnight (server date).', 'tasks'),
  ('commission-base', 'Commission Calculation', 'Commission = Order Amount × Level Commission Rate. Example: 50,000 Ks × 2.5% = 1,250 Ks.', 'commission'),
  ('deposit-approval', 'Deposit Approval', 'Deposits increase Available Balance only after Admin approval. Pending deposits are not spendable.', 'wallet'),
  ('withdrawal-reserve', 'Withdrawal Reserve', 'When a withdrawal is submitted, the amount is reserved from Available Balance. Rejected withdrawals return funds to Available Balance.', 'wallet'),
  ('level-upgrade', 'Level Upgrade', 'Levels upgrade automatically when completed task count and total commission thresholds are met. Commission rate uses the level at task completion time.', 'level')
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(40),
  entity_id INTEGER,
  meta JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Ensure every customer has a wallet
INSERT INTO wallets (user_id)
SELECT id FROM users WHERE role = 'customer'
ON CONFLICT (user_id) DO NOTHING;
