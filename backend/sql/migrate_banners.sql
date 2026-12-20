-- Home page banners (admin-managed)
CREATE TABLE IF NOT EXISTS home_banners (
  id SERIAL PRIMARY KEY,
  title VARCHAR(120) NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  link_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_home_banners_active_sort
  ON home_banners (is_active, sort_order, id);

-- Seed demo banners if empty
INSERT INTO home_banners (title, image_url, link_url, sort_order, is_active)
SELECT * FROM (VALUES
  (
    'Welcome Bonus',
    'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=800&h=360&fit=crop',
    '/app/deposit',
    1,
    TRUE
  ),
  (
    'Daily Tasks',
    'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=800&h=360&fit=crop',
    '/app/tasks',
    2,
    TRUE
  ),
  (
    'VIP Upgrade',
    'https://images.unsplash.com/photo-1556740758-90de374c12ad?w=800&h=360&fit=crop',
    '/app/level',
    3,
    TRUE
  )
) AS v(title, image_url, link_url, sort_order, is_active)
WHERE NOT EXISTS (SELECT 1 FROM home_banners LIMIT 1);
