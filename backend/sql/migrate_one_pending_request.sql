CREATE UNIQUE INDEX IF NOT EXISTS idx_one_pending_deposit
  ON deposit_requests (user_id)
  WHERE status = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_pending_withdrawal
  ON withdrawal_requests (user_id)
  WHERE status = 'pending';
