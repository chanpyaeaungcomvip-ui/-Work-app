const db = require('../config/database');
const { MIN_PRICE, MAX_PRICE, generateUniqueFill } = require('../data/consumerCatalog');
const { invalidateCatalogCache } = require('./catalogService');
const { upsertRows } = require('./shopifyCatalogImport');

const TARGET = 1000;
const AMAZON_QUERIES = [
  { k: 'wireless earbuds', pages: 2 },
  { k: 'bluetooth speaker', pages: 1 },
  { k: 'smart watch', pages: 2 },
  { k: 'coffee maker', pages: 1 },
  { k: 'running shoes', pages: 2 },
  { k: 'backpack', pages: 1 },
  { k: 'air fryer', pages: 1 },
  { k: 'laptop stand', pages: 1 },
  { k: 'desk lamp', pages: 1 },
  { k: 'yoga mat', pages: 1 },
  { k: 'electric toothbrush', pages: 1 },
  { k: 'kitchen mixer', pages: 1 },
  { k: 'macbook pro', pages: 1, s: 'price-desc-rank' },
  { k: '85 inch tv', pages: 1, s: 'price-desc-rank' },
  { k: 'luxury swiss watch', pages: 1, s: 'price-desc-rank' },
  { k: 'diamond necklace', pages: 1, s: 'price-desc-rank' },
  { k: 'gold bracelet 18k', pages: 1, s: 'price-desc-rank' },
  { k: 'designer handbag', pages: 1, s: 'price-desc-rank' },
  { k: 'professional espresso machine', pages: 1, s: 'price-desc-rank' },
  { k: 'refrigerator french door', pages: 1, s: 'price-desc-rank' },
  { k: 'electric bike', pages: 1, s: 'price-desc-rank' },
  { k: 'oled tv 77 inch', pages: 1, s: 'price-desc-rank' },
  { k: 'home theater projector', pages: 1, s: 'price-desc-rank' },
  { k: 'king mattress', pages: 1, s: 'price-desc-rank' },
  { k: 'dslr camera', pages: 1, s: 'price-desc-rank' },
];

function biggerThumb(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  return s.replace(/\._AC_[^.]+\./, '._AC_UL800_.').replace(/\._SX\d+_\./, '._SX679_.');
}

function dollars(raw, extracted) {
  if (Number.isFinite(Number(extracted)) && Number(extracted) > 0) {
    return Math.round(Number(extracted) * 100) / 100;
  }
  const n = Number(String(raw || '').replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

function mapAmazonHit(hit, categoryHint) {
  const asin = String(hit.asin || '').trim();
  const title = String(hit.title || '').trim();
  const image = biggerThumb(hit.thumbnail || hit.image);
  const price = dollars(hit.price, hit.extracted_price);
  if (!asin || !title || !image || price == null) return null;
  if (price < MIN_PRICE || price > MAX_PRICE) return null;
  return {
    sku: `AZ${asin}`.slice(0, 32),
    name: title.slice(0, 200),
    category: String(categoryHint || 'Amazon').slice(0, 80),
    image_url: image.slice(0, 2000),
    price,
  };
}

async function fetchAmazonPage(apiKey, query, page) {
  const params = new URLSearchParams({
    engine: 'amazon',
    amazon_domain: 'amazon.com',
    k: query.k,
    page: String(page),
    api_key: apiKey,
    json_restrictor: 'organic_results[].{asin,title,thumbnail,price,extracted_price}',
  });
  if (query.s) params.set('s', query.s);
  const res = await fetch(`https://serpapi.com/search.json?${params}`, {
    headers: { Accept: 'application/json', 'User-Agent': 'HipVan-catalog/1.0' },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`SerpAPI ${res.status}: ${body.slice(0, 180)}`);
  }
  return res.json();
}

async function importAmazonViaSerpApi(apiKey, need) {
  const unique = new Map();
  const errors = [];
  if (!apiKey) return { fetched: 0, errors: ['SERPAPI_API_KEY missing'] };

  outer: for (const query of AMAZON_QUERIES) {
    for (let page = 1; page <= (query.pages || 1); page += 1) {
      try {
        const json = await fetchAmazonPage(apiKey, query, page);
        const hits = Array.isArray(json.organic_results) ? json.organic_results : [];
        for (const hit of hits) {
          const row = mapAmazonHit(hit, query.k);
          if (row) unique.set(row.sku, row);
          if (unique.size >= need) break outer;
        }
      } catch (err) {
        errors.push(`${query.k} p${page}: ${err.message}`);
        if (errors.length >= 3 && unique.size === 0) break outer;
      }
      await new Promise((r) => setTimeout(r, 220));
    }
  }

  const rows = [...unique.values()];
  if (!rows.length) return { fetched: 0, inserted: 0, updated: 0, errors };
  const { inserted, updated } = await upsertRows(rows);
  return { fetched: rows.length, inserted, updated, errors };
}

async function importDummyJson(need) {
  const res = await fetch('https://dummyjson.com/products?limit=194', {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`DummyJSON ${res.status}`);
  const json = await res.json();
  const list = Array.isArray(json.products) ? json.products : [];
  const rows = [];
  for (const p of list) {
    if (rows.length >= need) break;
    const title = String(p.title || '').trim();
    const image = String(p.thumbnail || p.images?.[0] || '').trim();
    let price = Number(p.price);
    if (!title || !image || !Number.isFinite(price) || price <= 0) continue;
    if (price < MIN_PRICE) price = MIN_PRICE;
    if (price > MAX_PRICE) continue;
    const brand = String(p.brand || '').trim();
    rows.push({
      sku: `DJ${p.id}`.slice(0, 32),
      name: (brand ? `${brand} ${title}` : title).slice(0, 200),
      category: String(p.category || 'General').slice(0, 80),
      image_url: image.slice(0, 2000),
      price: Math.round(price * 100) / 100,
    });
  }
  if (!rows.length) return { fetched: 0, inserted: 0, updated: 0 };
  const { inserted, updated } = await upsertRows(rows);
  return { fetched: rows.length, inserted, updated };
}

async function activeCount() {
  const r = await db.query(`SELECT COUNT(*)::int AS n FROM catalog_products WHERE is_active = TRUE`);
  return r.rows[0].n;
}

async function fillUniqueToTarget(target) {
  const have = await activeCount();
  const need = Math.max(0, target - have);
  if (!need) return { fetched: 0, inserted: 0, updated: 0, skipped: 0 };
  const existing = await db.query(
    `SELECT lower(trim(name)) AS n, image_url FROM catalog_products WHERE is_active = TRUE`
  );
  const names = new Set(existing.rows.map((r) => r.n));
  const images = new Set(existing.rows.map((r) => String(r.image_url || '').split('?')[0]));
  const generated = generateUniqueFill(need + 80, have);
  const rows = [];
  for (const p of generated) {
    if (rows.length >= need) break;
    if (names.has(p.name.toLowerCase())) continue;
    if (images.has(p.image_url)) continue;
    rows.push(p);
    names.add(p.name.toLowerCase());
    images.add(p.image_url);
  }
  if (!rows.length) return { fetched: 0, inserted: 0, updated: 0 };
  const { inserted, updated } = await upsertRows(rows);
  return { fetched: rows.length, inserted, updated };
}

async function importAmazonCatalog({ apiKey = '', target = TARGET } = {}) {
  const key = String(apiKey || process.env.SERPAPI_API_KEY || process.env.SERPAPI_KEY || '').trim();
  const amazon = await importAmazonViaSerpApi(key, target);
  const dummy = await importDummyJson(target).catch((err) => ({
    fetched: 0,
    inserted: 0,
    updated: 0,
    error: err.message,
  }));
  const fill = await fillUniqueToTarget(target);
  invalidateCatalogCache();
  const after = await db.query(
    `SELECT COUNT(*)::int AS n, MIN(price)::float AS mn, MAX(price)::float AS mx
     FROM catalog_products WHERE is_active = TRUE`
  );
  return {
    amazon,
    dummyjson: dummy,
    fill,
    active: after.rows[0].n,
    min_price: after.rows[0].mn,
    max_price: after.rows[0].mx,
    target,
  };
}

module.exports = { importAmazonCatalog, TARGET };
