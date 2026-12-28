const store = new Map();

function getIp(req) {
  // Cloudflare sets cf-connecting-ip itself. The first x-forwarded-for entry is whatever the caller typed,
  // so trusting it let anyone dodge every limit by sending a new one each time.
  return (req.headers || {})['cf-connecting-ip'] || req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(key, limit, windowMs) {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || now - entry.start > windowMs) {
    store.set(key, { start: now, count: 1 });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count++;
  return true;
}

module.exports = { getIp, checkRateLimit };
