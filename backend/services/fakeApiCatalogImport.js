const db = require('../config/database');
const { MIN_PRICE, MAX_PRICE } = require('../data/consumerCatalog');
const { invalidateCatalogCache } = require('./catalogService');
const { upsertRows } = require('./shopifyCatalogImport');

const BASE = 'https://fakeapi.net';

const CATEGORY_PHOTOS = {
  electronics: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600&h=600&fit=crop',
  clothing: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&h=600&fit=crop',
  footwear: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&h=600&fit=crop',
  appliances: 'https://images.unsplash.com/photo-1570222094114-d054a817e56b?w=600&h=600&fit=crop',
  sports: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=600&h=600&fit=crop',
  furniture: 'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=600&h=600&fit=crop',
  accessories: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=600&h=600&fit=crop',
  outdoor: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=600&h=600&fit=crop',
  health: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&h=600&fit=crop',
};

function skuFor(id) {
  return `FA${String(id)}`.slice(0, 32);
}

function titleCase(s) {
  return String(s || '')
    .trim()
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function mapProduct(p) {
  const id = p?.id;
  const title = String(p?.title || '').trim();
  if (!id || !title) return null;
  let price = Number(p.price);
  if (!Number.isFinite(price) || price <= 0) return null;
  price = Math.round(price * 100) / 100;
  if (price < MIN_PRICE) price = MIN_PRICE;
  if (price > MAX_PRICE) return null;
  const category = titleCase(p.category || 'General').slice(0, 80) || 'General';
  const brand = String(p.brand || '').trim();
  const name = (brand ? `${brand} ${title}` : title).slice(0, 200);
  const key = String(p.category || '').toLowerCase();
  const image_url =
    CATEGORY_PHOTOS[key] || `https://picsum.photos/seed/fakeapi-${id}/600/600`;
  return { sku: skuFor(id), name, category, image_url, price };
}

async function fetchAllProducts() {
  const rows = [];
  for (let page = 1; page <= 20; page += 1) {
    const res = await fetch(`${BASE}/products?page=${page}&limit=100`, {
      headers: { Accept: 'application/json', 'User-Agent': 'HipVan-catalog/1.0' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`FakeAPI ${res.status}`);
    const json = await res.json();
    const list = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
    if (!list.length) break;
    for (const p of list) {
      const mapped = mapProduct(p);
      if (mapped) rows.push(mapped);
    }
    const total = Number(json?.pagination?.total);
    if (Number.isFinite(total) && rows.length >= total) break;
    if (list.length < 100) break;
  }
  return rows;
}

async function importFakeEcommerceCatalog() {
  const mapped = await fetchAllProducts();
  if (!mapped.length) throw new Error('FakeAPI returned no products');
  const unique = new Map(mapped.map((r) => [r.sku, r]));
  const { inserted, updated } = await upsertRows([...unique.values()]);
  invalidateCatalogCache();
  const count = await db.query(
    `SELECT COUNT(*)::int AS n FROM catalog_products WHERE is_active = TRUE`
  );
  return {
    source: `${BASE}/products`,
    fetched: unique.size,
    inserted,
    updated,
    active: count.rows[0].n,
  };
}

module.exports = { importFakeEcommerceCatalog, mapProduct };
