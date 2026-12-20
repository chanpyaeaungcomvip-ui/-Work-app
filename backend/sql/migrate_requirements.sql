-- Align existing Neon schema with Admin + Customer requirements
-- Keep table name: users (do NOT create app_users)

-- Order workflow: pending → approved/cancelled → in_progress → completed
DO $$ BEGIN
  ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'approved';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS title VARCHAR(200);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS description TEXT;

UPDATE orders
SET title = COALESCE(NULLIF(title, ''), product_name)
WHERE title IS NULL OR title = '';

UPDATE orders
SET description = COALESCE(description, notes)
WHERE description IS NULL;

CREATE TABLE IF NOT EXISTS order_status_history (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  old_status VARCHAR(30),
  new_status VARCHAR(30) NOT NULL,
  changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON order_status_history(order_id);

-- Copy prior order history if present
INSERT INTO order_status_history (order_id, old_status, new_status, changed_by, note, created_at)
SELECT entity_id, old_status, new_status, changed_by, note, created_at
FROM status_history
WHERE entity_type = 'order'
  AND NOT EXISTS (
    SELECT 1 FROM order_status_history osh
    WHERE osh.order_id = status_history.entity_id
      AND osh.new_status = status_history.new_status
      AND osh.created_at = status_history.created_at
  );

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(40) NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  related_type VARCHAR(20),
  related_id INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
