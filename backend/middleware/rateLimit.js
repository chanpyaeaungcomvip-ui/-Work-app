const buckets = new Map();

function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return String(forwarded).split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function prune(now, windowMs) {
  for (const [key, entry] of buckets) {
    if (now - entry.start > windowMs * 4) buckets.delete(key);
  }
}

function rateLimit({ windowMs = 15 * 60 * 1000, max = 30, prefix = 'rl' } = {}) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${prefix}:${clientIp(req)}`;
    let entry = buckets.get(key);
    if (!entry || now - entry.start >= windowMs) {
      entry = { start: now, count: 0 };
      buckets.set(key, entry);
    }
    entry.count += 1;
    if (entry.count === 1 && buckets.size > 5000) prune(now, windowMs);

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - entry.count)));

    if (entry.count > max) {
      const retry = Math.ceil((entry.start + windowMs - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retry)));
      return res.status(429).json({ message: 'Too many requests. Please try again later.' });
    }
    next();
  };
}

module.exports = { rateLimit, clientIp };
