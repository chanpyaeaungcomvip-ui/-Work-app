ALTER TABLE chat_threads
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_chat_threads_closed
  ON chat_threads (status, closed_at DESC)
  WHERE status = 'closed';
