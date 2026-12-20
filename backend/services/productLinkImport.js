const crypto = require('crypto');
const dns = require('dns').promises;
const net = require('net');
const { MIN_PRICE, MAX_PRICE } = require('../data/consumerCatalog');
const { invalidateCatalogCache } = require('./catalogService');
const { mapShopifyProduct, upsertRows } = require('./shopifyCatalogImport');

const MAX_BYTES = 1_500_000;
const MAX_HOPS = 4;

function fail(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function isPrivateIp(ip) {
  const kind = net.isIP(ip);
  if (kind === 4) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (kind === 6) {
    const n = ip.toLowerCase();
    return n === '::1' || n.startsWith('fc') || n.startsWith('fd') || n.startsWith('fe8') || n.startsWith('fe9') || n.startsWith('fea') || n.startsWith('feb');
  }
  return true;
}

async function assertPublicUrl(raw) {
  let url;
  try {
    url = new URL(String(raw || '').trim());
  } catch {
    throw fail('Paste a full product link, including https://');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw fail('Only http and https product links are allowed');
  }
  if (url.username || url.password) throw fail('Remove the username and password from the link');
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw fail('That link is not a public product page');
  }
  const addresses = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (!addresses.length) throw fail('Could not find that website');
  if (addresses.some((row) => isPrivateIp(row.address))) {
    throw fail('That link points to a private network');
  }
  return url;
}

async function readLimited(res) {
  const reader = res.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) throw fail('That page is too large to read');
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

async function fetchPublic(start) {
  let current = await assertPublicUrl(start);
  for (let hop = 0; hop < MAX_HOPS; hop += 1) {
    const res = await fetch(current.href, {
      redirect: 'manual',
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/json;q=0.9',
        'User-Agent': 'HipVanCatalog/1.0 (+https://airexpmarketplate.tech)',
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get('location');
      if (!next) throw fail('The product link redirected without a destination');
      current = await assertPublicUrl(new URL(next, current).href);
      continue;
    }
    if (!res.ok) {
      const host = current.hostname.toLowerCase();
      if ((res.status === 403 || res.status === 503) && host.endsWith('ebay.com')) {
        throw fail('eBay did not let the shop read that page. Use Add product and type the price you see.');
      }
      throw fail(`The product page returned ${res.status}`);
    }
    const body = await readLimited(res);
    const type = String(res.headers.get('content-type') || '');
    return { url: current, type, body: body.toString('utf8') };
  }
  throw fail('The product link redirected too many times');
}

function absUrl(value, base) {
  const s = String(value || '').trim();
  if (!s) return '';
  try {
    return new URL(s, base).href;
  } catch {
    return '';
  }
}

function money(value) {
  if (value == null || value === '') return null;
  if (typeof value === 'object') return money(value.price ?? value.lowPrice ?? value.value);
  const n = Number(String(value).replace(/,/g, '').replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

function currencyOf(node) {
  if (!node || typeof node !== 'object') return '';
  return String(node.priceCurrency || node.currency || '').trim().toUpperCase();
}

function firstImage(image, base) {
  if (!image) return '';
  if (typeof image === 'string') return absUrl(image, base);
  if (Array.isArray(image)) return firstImage(image[0], base);
  return absUrl(image.url || image.contentUrl || image.src, base);
}

function walkNodes(node, out) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((item) => walkNodes(item, out));
    return;
  }
  const type = node['@type'];
  const types = Array.isArray(type) ? type : [type];
  if (types.some((item) => String(item || '').toLowerCase() === 'product')) out.push(node);
  if (Array.isArray(node['@graph'])) walkNodes(node['@graph'], out);
}

function decodeHtml(value) {
  return String(value || '')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function fromJsonLd(html, base) {
  const blocks = [...html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)];
  const products = [];
  for (const block of blocks) {
    try {
      walkNodes(JSON.parse(decodeHtml(block[1])), products);
    } catch {
      /* ignore broken blocks */
    }
  }
  const itemId = String(base || '').match(/\/itm\/(?:[^/]+\/)?(\d{6,})/)?.[1];
  const product = products.find((item) => itemId && JSON.stringify(item.offers || '').includes(itemId)) || products[0];
  if (!product) return null;
  const offer = Array.isArray(product.offers) ? product.offers[0] : product.offers;
  return {
    name: String(product.name || '').trim(),
    image: firstImage(product.image, base),
    price: money(offer?.price ?? offer?.lowPrice ?? product.price),
    currency: currencyOf(offer) || currencyOf(product),
    category: String(
      (typeof product.category === 'string' && product.category)
      || product.brand?.name
      || ''
    ).trim(),
  };
}

function ebayPrice(html, pageUrl) {
  const itemId = String(pageUrl || '').match(/\/itm\/(?:[^/]+\/)?(\d{6,})/)?.[1];
  if (itemId) {
    const near = html.match(new RegExp(
      `item_id"\\s*:\\s*\\[\\s*"${itemId}"\\s*\\][\\s\\S]{0,400}?price"\\s*:\\s*\\[\\s*"([0-9]+(?:\\.[0-9]+)?)"`
    ));
    if (near) return { price: money(near[1]), currency: 'USD' };
  }
  const offer = html.match(/"price"\s*:\s*"([0-9]+(?:\.[0-9]+)?)"\s*,\s*"priceCurrency"\s*:\s*"USD"|"priceCurrency"\s*:\s*"USD"\s*,\s*"price"\s*:\s*"([0-9]+(?:\.[0-9]+)?)"/);
  if (offer) return { price: money(offer[1] || offer[2]), currency: 'USD' };
  const shown = html.match(/ux-textspans[^>]*>\s*US\s*\$\s*([0-9][0-9,]*(?:\.[0-9]{2})?)/i);
  if (shown) return { price: money(shown[1]), currency: 'USD' };
  return null;
}

function meta(html, key) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name|itemprop)=["']${key}["']`,
    'i'
  );
  const m = html.match(re);
  return (m?.[1] || m?.[2] || '').trim();
}

function fromHtml(html, base) {
  const linked = fromJsonLd(html, base) || {};
  const ebay = linked.price == null ? ebayPrice(html, base) : null;
  const name = (linked.name || meta(html, 'og:title') || (html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || ''))
    .replace(/\s+\|\s+eBay\s*$/i, '')
    .trim();
  const image = linked.image || absUrl(meta(html, 'og:image'), base);
  const price = linked.price ?? ebay?.price ?? money(meta(html, 'product:price:amount') || meta(html, 'price'));
  const currency = linked.currency || ebay?.currency || meta(html, 'product:price:currency').toUpperCase();
  const category = linked.category || meta(html, 'product:category');
  return { name, image, price, currency, category };
}

function skuFor(url) {
  const hash = crypto.createHash('sha256').update(url.href).digest('hex').slice(0, 20);
  return `LK${hash}`;
}

function checkPrice(price, currency) {
  if (currency && currency !== 'USD') {
    throw fail(`This page is priced in ${currency}. The shop only stores USD`);
  }
  if (price == null) throw fail('Could not find a price on that page');
  if (price < MIN_PRICE || price > MAX_PRICE) {
    throw fail(`Price must be between $${MIN_PRICE} and $${MAX_PRICE}`);
  }
  return price;
}

async function importProductFromLink(raw) {
  const page = await assertPublicUrl(raw);
  const shopify = page.pathname.match(/\/products\/([a-z0-9-]+)/i);
  if (shopify) {
    try {
      const endpoint = `${page.origin}/products/${shopify[1]}.js`;
      const fetched = await fetchPublic(endpoint);
      const json = JSON.parse(fetched.body);
      const row = mapShopifyProduct(json, { cents: true })[0];
      if (row) return saveRow(row);
      const shown = money(json?.variants?.[0]?.price);
      const usd = shown == null ? null : Math.round(shown) / 100;
      if (usd != null) checkPrice(usd, 'USD');
    } catch (err) {
      const stop = err.status === 400 && /private network|too large|redirected|username|Price must be|priced in/.test(err.message);
      if (stop) throw err;
    }
  }

  const fetched = await fetchPublic(page.href);
  if (fetched.type.includes('json')) {
    let json;
    try {
      json = JSON.parse(fetched.body);
    } catch {
      throw fail('That link did not return product data');
    }
    const item = json?.data && !Array.isArray(json.data) ? json.data : json;
    if (Array.isArray(item) || Array.isArray(item?.data)) {
      throw fail('Paste one product page, not a product list');
    }
    const row = {
      sku: skuFor(fetched.url),
      name: String(item.title || item.name || '').trim().slice(0, 200),
      category: String(item.category || item.brand || 'General').trim().slice(0, 80) || 'General',
      image_url: absUrl(item.image || item.thumbnail || item.images?.[0], fetched.url.href).slice(0, 2000),
      price: checkPrice(money(item.price ?? item.discountedPrice), String(item.currency || 'USD').toUpperCase()),
    };
    if (!row.name || !row.image_url) throw fail('Could not find a name and image on that page');
    return saveRow(row);
  }

  const parsed = fromHtml(fetched.body, fetched.url.href);
  const name = parsed.name.replace(/\s+/g, ' ').slice(0, 200);
  const image_url = parsed.image.slice(0, 2000);
  if (parsed.price == null) {
    if (!name || !image_url) throw fail('Could not find a price on that page');
    return {
      needs_price: true,
      product: {
        name,
        category: String(parsed.category || 'General').slice(0, 80) || 'General',
        image_url,
        price: '',
      },
    };
  }
  const row = {
    sku: skuFor(fetched.url),
    name,
    category: String(parsed.category || 'General').slice(0, 80) || 'General',
    image_url,
    price: checkPrice(parsed.price, parsed.currency),
  };
  if (!row.name || !row.image_url) throw fail('Could not find a product name and image on that page');
  return saveRow(row);
}

async function saveRow(row) {
  const { inserted, updated } = await upsertRows([row]);
  invalidateCatalogCache();
  return { product: row, inserted, updated };
}

module.exports = { importProductFromLink, assertPublicUrl, fromHtml };
