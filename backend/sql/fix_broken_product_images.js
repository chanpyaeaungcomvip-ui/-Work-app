require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('../config/database');

const BROKEN = [
  'photo-1608043152269',
  'photo-1584990347449',
  'photo-1548036328',
  'photo-1461896836934',
  'photo-1584917865442',
  'photo-1590874103328',
];

async function run() {
  const pan = await db.query(
    `SELECT name, image_url FROM catalog_products WHERE name ILIKE '%Nonstick Fry Pan%' LIMIT 5`
  );
  console.log('fry pans', pan.rows);

  const like = BROKEN.map((_, i) => `product_image LIKE $${i + 1}`).join(' OR ');
  const params = BROKEN.map((b) => `%${b}%`);
  const brokenOrders = await db.query(
    `SELECT id, product_name FROM orders WHERE ${like}`,
    params
  );
  console.log('broken order images', brokenOrders.rowCount);

  if (brokenOrders.rowCount) {
    const upd = await db.query(
      `UPDATE orders o
       SET product_image = c.image_url
       FROM catalog_products c
       WHERE o.product_name = c.name
         AND (${BROKEN.map((_, i) => `o.product_image LIKE $${i + 1}`).join(' OR ')})`,
      params
    );
    console.log('orders repaired', upd.rowCount);
  }

  await db.pool.end();
}

run().catch(async (err) => {
  console.error(err);
  await db.pool.end();
  process.exit(1);
});
