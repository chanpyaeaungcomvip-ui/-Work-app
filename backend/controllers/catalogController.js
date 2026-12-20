const db = require('../config/database');
const { pushLike, toInt } = require('../utils/sqlSafe');
const { invalidateCatalogCache, MIN_PRICE } = require('../services/catalogService');
const { MAX_PRICE } = require('../data/consumerCatalog');
const { importShopifyCatalog } = require('../services/shopifyCatalogImport');
const { importFakeEcommerceCatalog } = require('../services/fakeApiCatalogImport');
const { importAmazonCatalog } = require('../services/amazonSerpCatalogImport');
const { importProductFromLink } = require('../services/productLinkImport');

function mapRow(row) {
  if (!row) return null;
  return {
    ...row,
    price: Number(row.price),
  };
}

async function adminListProducts(req, res) {
  try {
    const search = String(req.query.search || '').trim();
    const page = Math.max(1, toInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(10, toInt(req.query.limit) || 40));
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];
    if (req.query.active === '1') conditions.push('is_active = TRUE');
    if (req.query.active === '0') conditions.push('is_active = FALSE');
    const category = String(req.query.category || '').trim();
    if (category) {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }
    pushLike(conditions, params, ['name', 'sku', 'category'], search);
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const count = await db.query(`SELECT COUNT(*)::int AS n FROM catalog_products ${where}`, params);
    params.push(limit, offset);
    const result = await db.query(
      `SELECT id, sku, name, category, image_url, price::float AS price, is_active, sort_order, created_at
       FROM catalog_products
       ${where}
       ORDER BY is_active DESC, sort_order ASC, price ASC, id ASC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    const cats = await db.query(
      `SELECT DISTINCT category
       FROM catalog_products
       WHERE category IS NOT NULL AND btrim(category) <> ''
       ORDER BY category`
    );
    res.json({
      data: result.rows.map(mapRow),
      total: count.rows[0].n,
      page,
      limit,
      categories: cats.rows.map((row) => row.category),
    });
  } catch (err) {
    console.error('Admin list products error:', err);
    res.status(500).json({ message: 'Failed to load products' });
  }
}

async function publicHotProducts(_req, res) {
  try {
    const result = await db.query(
      `SELECT id, name, image_url, price::float AS price, category
       FROM catalog_products
       WHERE is_active = TRUE AND price BETWEEN 8 AND 400
       ORDER BY sort_order ASC
       LIMIT 16`
    );
    res.json({ data: result.rows.map(mapRow) });
  } catch (err) {
    console.error('Hot products error:', err);
    res.status(500).json({ message: 'Failed to load products' });
  }
}

function parseProductBody(body) {
  const name = String(body.name || '').trim();
  const price = Number(body.price);
  const image_url = String(body.image_url || '').trim();
  const category = String(body.category || 'General').trim().slice(0, 80);
  const sku = String(body.sku || '').trim().slice(0, 32) || null;
  const sort_order = toInt(body.sort_order) ?? 0;
  const is_active = body.is_active !== false;
  if (!name) return { error: 'Product name is required' };
  if (!Number.isFinite(price) || price < MIN_PRICE) {
    return { error: `Price must be at least $${MIN_PRICE}` };
  }
  if (price > MAX_PRICE * 2) {
    return { error: `Price is too high (max $${MAX_PRICE})` };
  }
  if (image_url.length > 2_500_000) {
    return { error: 'Image is too large' };
  }
  return {
    name,
    price: Math.round(price * 100) / 100,
    image_url: image_url || null,
    category,
    sku,
    sort_order,
    is_active,
  };
}

async function adminCreateProduct(req, res) {
  try {
    const parsed = parseProductBody(req.body);
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    const sku = parsed.sku || `CUS${Date.now().toString(36).toUpperCase()}`;
    const result = await db.query(
      `INSERT INTO catalog_products (sku, name, category, image_url, price, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, sku, name, category, image_url, price::float AS price, is_active, sort_order`,
      [sku, parsed.name, parsed.category, parsed.image_url, parsed.price, parsed.sort_order, parsed.is_active]
    );
    invalidateCatalogCache();
    res.status(201).json({ data: mapRow(result.rows[0]) });
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ message: 'SKU already exists' });
    console.error('Create product error:', err);
    res.status(500).json({ message: 'Failed to create product' });
  }
}

async function adminUpdateProduct(req, res) {
  try {
    const id = toInt(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid product' });
    const parsed = parseProductBody(req.body);
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    const result = await db.query(
      `UPDATE catalog_products
       SET name = $1, category = $2, image_url = $3, price = $4, sort_order = $5, is_active = $6,
           sku = COALESCE($7, sku)
       WHERE id = $8
       RETURNING id, sku, name, category, image_url, price::float AS price, is_active, sort_order`,
      [
        parsed.name,
        parsed.category,
        parsed.image_url,
        parsed.price,
        parsed.sort_order,
        parsed.is_active,
        parsed.sku,
        id,
      ]
    );
    if (!result.rows[0]) return res.status(404).json({ message: 'Product not found' });
    invalidateCatalogCache();
    res.json({ data: mapRow(result.rows[0]) });
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ message: 'SKU already exists' });
    console.error('Update product error:', err);
    res.status(500).json({ message: 'Failed to update product' });
  }
}

async function adminDeleteProduct(req, res) {
  try {
    const id = toInt(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid product' });
    const client = await db.pool.connect();
    let deleted = false;
    try {
      await client.query('BEGIN');
      await client.query(`UPDATE lucky_gift_injections SET product_id = NULL WHERE product_id = $1`, [id]);
      const result = await client.query(`DELETE FROM catalog_products WHERE id = $1 RETURNING id`, [id]);
      deleted = Boolean(result.rows[0]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    if (!deleted) return res.status(404).json({ message: 'Product not found' });
    invalidateCatalogCache();
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({ message: 'Failed to delete product' });
  }
}

async function adminBulkDeleteProducts(req, res) {
  try {
    const ids = [...new Set(
      (Array.isArray(req.body?.ids) ? req.body.ids : [])
        .map((id) => toInt(id))
        .filter((id) => id && id > 0)
    )];
    if (!ids.length) return res.status(400).json({ message: 'Choose products to delete' });
    if (ids.length > 200) return res.status(400).json({ message: 'Delete 200 or fewer at a time' });
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE lucky_gift_injections SET product_id = NULL WHERE product_id = ANY($1::int[])`,
        [ids]
      );
      const result = await client.query(
        `DELETE FROM catalog_products WHERE id = ANY($1::int[])`,
        [ids]
      );
      await client.query('COMMIT');
      invalidateCatalogCache();
      res.json({ ok: true, deleted: result.rowCount });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Bulk delete products error:', err);
    res.status(500).json({ message: 'Failed to delete products' });
  }
}

async function adminImportProductLink(req, res) {
  try {
    const url = String(req.body?.url || '').trim();
    if (!url) return res.status(400).json({ message: 'Paste a product link' });
    const data = await importProductFromLink(url);
    if (data.needs_price) {
      return res.json({
        needs_price: true,
        message: 'The name and image were found. Type the USD price shown on the page, then save.',
        data: data.product,
      });
    }
    res.json({
      message: data.inserted
        ? `Saved ${data.product.name}`
        : `Updated ${data.product.name}`,
      data,
    });
  } catch (err) {
    console.error('Product link import error:', err);
    res.status(400).json({ message: err.message || 'Could not read that product link' });
  }
}

async function adminImportShopify(req, res) {
  try {
    const shop = String(req.body?.shop || '').trim();
    const replaceSeed = req.body?.replace_seed !== false;
    const data = await importShopifyCatalog({ shop, replaceSeed });
    res.json({
      message: `Imported ${data.fetched} Shopify products (${data.inserted} new, ${data.updated} updated)`,
      data,
    });
  } catch (err) {
    console.error('Shopify catalog import error:', err);
    res.status(400).json({ message: err.message || 'Shopify import failed' });
  }
}

async function adminImportFakeApi(req, res) {
  try {
    const data = await importFakeEcommerceCatalog();
    res.json({
      message: `Imported ${data.fetched} FakeAPI products (${data.inserted} new, ${data.updated} updated)`,
      data,
    });
  } catch (err) {
    console.error('FakeAPI catalog import error:', err);
    res.status(400).json({ message: err.message || 'FakeAPI import failed' });
  }
}

async function adminImportAmazon(req, res) {
  try {
    const apiKey = String(req.body?.api_key || '').trim();
    const data = await importAmazonCatalog({ apiKey, target: 1000 });
    res.json({
      message: `Catalog now ${data.active} products · $${data.min_price}–$${data.max_price} (Amazon ${data.amazon.fetched}, fill ${data.fill.fetched})`,
      data,
    });
  } catch (err) {
    console.error('Amazon catalog import error:', err);
    res.status(400).json({ message: err.message || 'Amazon import failed' });
  }
}

module.exports = {
  adminListProducts,
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct,
  adminBulkDeleteProducts,
  adminImportProductLink,
  adminImportShopify,
  adminImportFakeApi,
  adminImportAmazon,
  publicHotProducts,
};
