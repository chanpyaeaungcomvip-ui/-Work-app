CREATE TABLE IF NOT EXISTS catalog_products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  image_url TEXT,
  price NUMERIC(18,2) NOT NULL CHECK (price >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE catalog_products
  ADD COLUMN IF NOT EXISTS sku VARCHAR(32),
  ADD COLUMN IF NOT EXISTS category VARCHAR(80);

UPDATE catalog_products
SET sku = 'LEGACY-' || id
WHERE sku IS NULL;

DROP INDEX IF EXISTS catalog_products_sku_uidx;
CREATE UNIQUE INDEX catalog_products_sku_uidx ON catalog_products (sku);

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS product_image TEXT;
