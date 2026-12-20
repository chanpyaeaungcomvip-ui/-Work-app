-- Catalog products for Lucky Gift injection
CREATE TABLE IF NOT EXISTS catalog_products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  image_url TEXT,
  price NUMERIC(18,2) NOT NULL CHECK (price >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO catalog_products (name, image_url, price, sort_order)
SELECT v.name, v.image_url, v.price, v.sort_order
FROM (VALUES
  ('Wireless Earbuds Pro', 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400', 29.99::numeric, 1),
  ('Smart Watch Sport', 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400', 89.00, 2),
  ('Leather Crossbody Bag', 'https://images.unsplash.com/photo-1548036328-c9fa89d128ac?w=400', 120.00, 3),
  ('Minimal Desk Lamp', 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400', 45.50, 4),
  ('Running Shoes Air', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400', 150.00, 5),
  ('Bluetooth Speaker Mini', 'https://images.unsplash.com/photo-1608043152269-423dbba4b7b9?w=400', 55.00, 6),
  ('Premium Headphones', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400', 199.00, 7),
  ('Fashion Sneakers', 'https://images.unsplash.com/photo-1521369909029-2afed882baee?w=400', 250.00, 8),
  ('Designer Sunglasses', 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=400', 320.00, 9),
  ('Luxury Watch Classic', 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=400', 500.00, 10)
) AS v(name, image_url, price, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM catalog_products LIMIT 1);

-- Expand injections to match shopmarkplate "Add injection"
ALTER TABLE lucky_gift_injections
  ADD COLUMN IF NOT EXISTS injection_orders INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS injection_cost NUMERIC(18,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS commission_type VARCHAR(20) NOT NULL DEFAULT 'percent',
  ADD COLUMN IF NOT EXISTS commission_value NUMERIC(18,4) NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS snap_catalog BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS product_id INTEGER REFERENCES catalog_products(id),
  ADD COLUMN IF NOT EXISTS product_name VARCHAR(200),
  ADD COLUMN IF NOT EXISTS product_image TEXT,
  ADD COLUMN IF NOT EXISTS product_price NUMERIC(18,2),
  ADD COLUMN IF NOT EXISTS locked_total NUMERIC(18,2),
  ADD COLUMN IF NOT EXISTS completed BOOLEAN NOT NULL DEFAULT FALSE;

-- Backfill commission_value from commission_rate where needed
UPDATE lucky_gift_injections
SET commission_value = COALESCE(commission_rate, 0.05) * 100,
    commission_type = 'percent'
WHERE commission_value IS NULL OR commission_value = 5;
