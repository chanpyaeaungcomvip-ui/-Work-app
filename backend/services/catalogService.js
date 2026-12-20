const db = require('../config/database');
const { MIN_PRICE } = require('../data/consumerCatalog');

let cache = { at: 0, rows: null };

function invalidateCatalogCache() {
  cache = { at: 0, rows: null };
}

async function listActiveProducts(client = db) {
  if (cache.rows && Date.now() - cache.at < 60_000) return cache.rows;
  const result = await client.query(
    `SELECT id, sku, name, category, image_url, price::float AS price, sort_order
     FROM catalog_products
     WHERE is_active = TRUE
     ORDER BY price ASC, id ASC`
  );
  cache = { at: Date.now(), rows: result.rows };
  return result.rows;
}

function normName(s) {
  return String(s || '').trim().toLowerCase();
}

function excludeSets(opts = {}) {
  return {
    names: new Set((opts.excludeNames || []).map(normName).filter(Boolean)),
    ids: new Set(
      (opts.excludeIds || [])
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n > 0)
    ),
    images: new Set((opts.excludeImages || []).map((s) => String(s || '').trim()).filter(Boolean)),
  };
}

function isExcludedProduct(p, sets) {
  if (!p || !sets) return false;
  if (sets.ids.has(Number(p.id))) return true;
  if (sets.names.has(normName(p.name))) return true;
  const img = String(p.image_url || '').trim();
  if (img && sets.images.has(img)) return true;
  return false;
}

function resolveNearestProduct(products, target) {
  if (!products.length) return null;
  const t = Number(target) || MIN_PRICE;
  let best = products[0];
  let bestDiff = Math.abs(Number(best.price) - t);
  for (const p of products) {
    const d = Math.abs(Number(p.price) - t);
    if (d < bestDiff) {
      best = p;
      bestDiff = d;
    }
  }
  return best;
}

/**
 * Products priced at or below available balance, preferring the high end so
 * commission (e.g. 1% of ~$70–$100 on a $100 wallet) stays meaningful.
 * Never returns a product above `available`.
 */
function pickFromEligible(eligible, opts = {}) {
  if (!eligible.length) return null;
  const walletCap = Math.round(Number(opts.walletCap) * 100) / 100;
  const rate = Number(opts.commissionRate);
  const dailyLimit = Math.max(1, Number(opts.dailyLimit) || 30);
  const targetProfit = Number(opts.targetDailyProfit);
  let profitFloor = MIN_PRICE;
  if (Number.isFinite(rate) && rate > 0 && Number.isFinite(targetProfit) && targetProfit > 0) {
    const need = targetProfit / (dailyLimit * rate);
    if (need <= walletCap) profitFloor = need;
  }

  const bandFloor = Math.max(MIN_PRICE, walletCap * 0.7, profitFloor);
  let pool = eligible.filter((p) => Number(p.price) >= bandFloor - 1e-9);
  if (!pool.length) {
    const richest = eligible.reduce((a, b) => (Number(a.price) >= Number(b.price) ? a : b));
    pool = [richest];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickProductUnderBalance(products, available, opts = {}) {
  const cap = Math.round(Number(available) * 100) / 100;
  if (!products.length || !(cap > 0)) return null;

  const sets = excludeSets(opts);
  const unused = products.filter((p) => !isExcludedProduct(p, sets));
  const unusedEligible = unused.filter((p) => Number(p.price) <= cap + 1e-9);
  if (unusedEligible.length) {
    return pickFromEligible(unusedEligible, { ...opts, walletCap: cap });
  }

  const eligible = products.filter((p) => Number(p.price) <= cap + 1e-9);
  if (!eligible.length) return null;
  return pickFromEligible(eligible, { ...opts, walletCap: cap });
}

async function pickProductForAmount(client, target) {
  const products = await listActiveProducts(client);
  const floor = Math.max(MIN_PRICE, Number(target) || MIN_PRICE);
  return resolveNearestProduct(products, floor);
}

async function pickProductForBalance(client, available, opts = {}) {
  const products = await listActiveProducts(client);
  return pickProductUnderBalance(products, available, opts);
}

module.exports = {
  listActiveProducts,
  resolveNearestProduct,
  pickProductUnderBalance,
  pickProductForAmount,
  pickProductForBalance,
  invalidateCatalogCache,
  MIN_PRICE,
};
