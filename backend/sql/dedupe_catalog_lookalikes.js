require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../config/database');
const { invalidateCatalogCache } = require('../services/catalogService');

function imgKey(url) {
  return String(url || '')
    .trim()
    .split('?')[0]
    .replace(/_\d+x\d+/g, '')
    .toLowerCase();
}

function baseName(name) {
  return String(name || '')
    .toLowerCase()
    .split(/\s+[—–]\s+/)[0]
    .replace(/\s+/g, ' ')
    .trim();
}

async function run() {
  const { rows } = await db.query(
    `SELECT id, sku, name, image_url, price::float AS price
     FROM catalog_products
     WHERE is_active = TRUE
     ORDER BY id ASC`
  );

  const keep = new Set();
  const seenBase = new Set();
  const seenImg = new Set();

  for (const p of rows) {
    const base = baseName(p.name);
    const img = imgKey(p.image_url);
    if ((base && seenBase.has(base)) || (img && seenImg.has(img))) continue;
    keep.add(p.id);
    if (base) seenBase.add(base);
    if (img) seenImg.add(img);
  }

  const hideIds = rows.map((p) => p.id).filter((id) => !keep.has(id));
  let deactivated = 0;
  for (let i = 0; i < hideIds.length; i += 200) {
    const chunk = hideIds.slice(i, i + 200);
    const res = await db.query(
      `UPDATE catalog_products SET is_active = FALSE WHERE id = ANY($1::int[]) AND is_active = TRUE`,
      [chunk]
    );
    deactivated += res.rowCount || 0;
  }

  invalidateCatalogCache();
  const after = await db.query(
    `SELECT COUNT(*)::int AS active,
            COUNT(DISTINCT image_url)::int AS unique_images,
            MIN(price)::float AS mn,
            MAX(price)::float AS mx
     FROM catalog_products WHERE is_active = TRUE`
  );
  console.log(
    JSON.stringify(
      {
        before: rows.length,
        kept: keep.size,
        deactivated,
        after: after.rows[0],
      },
      null,
      2
    )
  );
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
