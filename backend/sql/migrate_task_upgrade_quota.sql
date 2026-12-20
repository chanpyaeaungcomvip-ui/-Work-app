ALTER TABLE daily_task_counters
  ADD COLUMN IF NOT EXISTS opening_limit INTEGER;

ALTER TABLE daily_task_counters
  ADD COLUMN IF NOT EXISTS upgrade_bonus_granted BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE daily_task_counters
SET opening_limit = daily_limit
WHERE opening_limit IS NULL;
