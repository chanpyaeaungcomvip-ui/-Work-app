ALTER TABLE deposit_requests
  ADD COLUMN IF NOT EXISTS credited_amount NUMERIC(14,2);

UPDATE deposit_requests
SET credited_amount = amount
WHERE status = 'approved' AND credited_amount IS NULL;
