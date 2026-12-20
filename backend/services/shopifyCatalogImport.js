const db = require('../config/database');
const { MIN_PRICE, MAX_PRICE } = require('../data/consumerCatalog');
const { invalidateCatalogCache } = require('./catalogService');

const DEFAULT_SHOPS = [
  'theme-craft-demo.myshopify.com',
  'theme-dawn-demo.myshopify.com',
  'theme-sense-demo.myshopify.com',
  'theme-refresh-demo.myshopify.com',
  'theme-spotlight-demo.myshopify.com',
];

function absUrl(u) {
  const s = String(u || '').trim();
  if (!s) return '';
  if (s.startsWith('//')) return `https:${s}`;
  return s;
}

function skuFor(variantId) {
  return `SH${String(variantId)}`.slice(0, 32);
}

function parseHostAndHandle(input) {
  const raw = String(input || '').trim();
  if (!raw) return { host: '', handle: '' };
  let url = raw;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('Invalid Shopify shop URL');
  }
  const host = parsed.hostname.toLowerCase();
  if (!/^[a-z0-9.-]+$/.test(host) || host.length > 180) {
    throw new Error('Invalid Shopify shop host');
  }
  const m = parsed.pathname.match(/\/products\/([a-z0-9-]+)/i);
  return { host, handle: m ? m[1] : '' };
}

function dollars(raw, cents) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  const usd = cents ? n / 100 : n;
  return Math.round(usd * 100) / 100;
}

function mapShopifyProduct(p, { cents = false } = {}) {
  const rows = [];
  const variants = Array.isArray(p.variants) ? p.variants : [];
  const images = Array.isArray(p.images) ? p.images : [];
  const fallback = absUrl(
    typeof p.featured_image === 'string' ? p.featured_image : p.featured_image?.src || images[0]?.src
  );
  const category = String(p.product_type || p.vendor || 'General')
    .trim()
    .slice(0, 80) || 'General';
  const title = String(p.title || '').trim();
  if (!title) return rows;

  for (const v of variants) {
    const price = dollars(v.price, cents);
    if (price == null || price < MIN_PRICE || price > MAX_PRICE) continue;
    const image_url = absUrl(v.featured_image?.src) || fallback;
    if (!image_url) continue;
    rows.push({
      sku: skuFor(p.id || v.id),
      name: title.slice(0, 200),
      category,
      image_url: image_url.slice(0, 2000),
      price,
    });
    break;
  }
  return rows;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'HipVan-catalog/1.0',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    const err = new Error(`Shopify ${res.status} for ${url}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function fetchShopCatalog(host) {
  const rows = [];
  for (let page = 1; page <= 8; page += 1) {
    const data = await fetchJson(`https://${host}/products.json?limit=250&page=${page}`);
    const products = Array.isArray(data.products) ? data.products : [];
    if (!products.length) break;
    for (const p of products) rows.push(...mapShopifyProduct(p, { cents: false }));
    if (products.length < 250) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  return rows;
}

async function fetchProductJs(host, handle) {
  const data = await fetchJson(`https://${host}/products/${handle}.js`);
  return mapShopifyProduct(data, { cents: true });
}

async function upsertRows(rows) {
  let inserted = 0;
  let updated = 0;
  for (let i = 0; i < rows.length; i += 60) {
    const chunk = rows.slice(i, i + 60);
    const params = [];
    const values = chunk.map((p) => {
      const o = params.length;
      params.push(p.sku, p.name, p.category, p.image_url, p.price);
      return `($${o + 1}, $${o + 2}, $${o + 3}, $${o + 4}, $${o + 5}, TRUE)`;
    });
    const result = await db.query(
      `INSERT INTO catalog_products (sku, name, category, image_url, price, is_active)
       VALUES ${values.join(',')}
       ON CONFLICT (sku) DO UPDATE
         SET name = EXCLUDED.name,
             category = EXCLUDED.category,
             image_url = EXCLUDED.image_url,
             price = EXCLUDED.price,
             is_active = TRUE
       RETURNING (xmax = 0) AS inserted`,
      params
    );
    for (const row of result.rows) {
      if (row.inserted) inserted += 1;
      else updated += 1;
    }
  }
  return { inserted, updated };
}

async function importShopifyCatalog({ shop = '', replaceSeed = true } = {}) {
  const unique = new Map();
  const shopsTried = [];
  const errors = [];

  const trimmed = String(shop || '').trim();
  if (trimmed) {
    const { host, handle } = parseHostAndHandle(trimmed);
    shopsTried.push(handle ? `${host}/products/${handle}` : host);
    try {
      const rows = handle ? await fetchProductJs(host, handle) : await fetchShopCatalog(host);
      for (const r of rows) unique.set(r.sku, r);
    } catch (err) {
      errors.push(err.message);
    }
  } else {
    for (const host of DEFAULT_SHOPS) {
      shopsTried.push(host);
      try {
        const rows = await fetchShopCatalog(host);
        for (const r of rows) unique.set(r.sku, r);
      } catch (err) {
        errors.push(`${host}: ${err.message}`);
      }
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  const mapped = [...unique.values()];
  if (!mapped.length) {
    const detail = errors[0] || 'No products returned';
    const err = new Error(`Shopify import failed: ${detail}`);
    err.errors = errors;
    throw err;
  }

  const { inserted, updated } = await upsertRows(mapped);

  let deactivated = 0;
  if (replaceSeed && mapped.length >= 20) {
    const hide = await db.query(
      `UPDATE catalog_products
       SET is_active = FALSE
       WHERE is_active = TRUE AND sku LIKE 'TS%'
       RETURNING id`
    );
    deactivated = hide.rowCount || 0;
  }

  invalidateCatalogCache();
  const count = await db.query(
    `SELECT COUNT(*)::int AS n FROM catalog_products WHERE is_active = TRUE`
  );
  return {
    shops: shopsTried,
    fetched: mapped.length,
    inserted,
    updated,
    deactivated_seed: deactivated,
    active: count.rows[0].n,
    errors,
  };
}

module.exports = {
  DEFAULT_SHOPS,
  importShopifyCatalog,
  parseHostAndHandle,
  mapShopifyProduct,
  upsertRows,
};
