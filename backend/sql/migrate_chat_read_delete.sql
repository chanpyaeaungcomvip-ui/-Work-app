ALTER TABLE chat_messages
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_chat_messages_unread
  ON chat_messages (thread_id, sender_role)
  WHERE read_at IS NULL;
