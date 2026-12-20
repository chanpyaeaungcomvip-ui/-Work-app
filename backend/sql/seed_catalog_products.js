require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const db = require('../config/database');
const { generateCatalog } = require('../data/consumerCatalog');
const { invalidateCatalogCache } = require('../services/catalogService');

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'migrate_catalog_expand.sql'), 'utf8');
  const statements = sql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  for (const stmt of statements) {
    await db.query(stmt);
  }
}

async function seed() {
  await migrate();
  const products = generateCatalog(1000);
  const existing = await db.query(`SELECT COUNT(*)::int AS n FROM catalog_products`);
  const have = existing.rows[0].n;
  if (have >= 1000) {
    for (let i = 0; i < products.length; i += 80) {
      const chunk = products.slice(i, i + 80);
      const params = [];
      const values = chunk.map((p) => {
        const o = params.length;
        params.push(p.sku, p.image_url, p.category);
        return `($${o + 1}, $${o + 2}, $${o + 3})`;
      });
      await db.query(
        `UPDATE catalog_products AS c
         SET image_url = v.image_url, category = v.category
         FROM (VALUES ${values.join(',')}) AS v(sku, image_url, category)
         WHERE c.sku = v.sku`,
        params
      );
    }
    invalidateCatalogCache();
    console.log(`Catalog already has ${have} products — repaired category images`);
    return have;
  }

  for (let i = 0; i < products.length; i += 80) {
    const chunk = products.slice(i, i + 80);
    const params = [];
    const values = chunk.map((p) => {
      const o = params.length;
      params.push(p.sku, p.name, p.category, p.image_url, p.price, p.sort_order);
      return `($${o + 1}, $${o + 2}, $${o + 3}, $${o + 4}, $${o + 5}, $${o + 6}, TRUE)`;
    });
    await db.query(
      `INSERT INTO catalog_products (sku, name, category, image_url, price, sort_order, is_active)
       VALUES ${values.join(',')}
       ON CONFLICT (sku) DO UPDATE
         SET name = EXCLUDED.name,
             category = EXCLUDED.category,
             image_url = EXCLUDED.image_url,
             price = EXCLUDED.price,
             sort_order = EXCLUDED.sort_order,
             is_active = TRUE`,
      params
    );
  }

  invalidateCatalogCache();
  const after = await db.query(
    `SELECT COUNT(*)::int AS n, MIN(price)::float AS min_p, MAX(price)::float AS max_p
     FROM catalog_products WHERE is_active = TRUE`
  );
  console.log(
    `Catalog seed OK · ${after.rows[0].n} products · $${after.rows[0].min_p} – $${after.rows[0].max_p}`
  );
  return after.rows[0].n;
}

if (require.main === module) {
  seed()
    .then(async () => {
      await db.pool.end();
    })
    .catch(async (err) => {
      console.error(err);
      await db.pool.end();
      process.exit(1);
    });
}

module.exports = { seed, migrate };
