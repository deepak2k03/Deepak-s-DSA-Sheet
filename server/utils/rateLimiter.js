const windows = new Map();

// Periodically purge expired rate-limiting windows to prevent memory leaks
const CLEANUP_INTERVAL_MS = 60 * 1000;
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, record] of windows.entries()) {
    if (now > record.resetAt) {
      windows.delete(key);
    }
  }
}, CLEANUP_INTERVAL_MS);

if (typeof cleanupTimer.unref === 'function') {
  cleanupTimer.unref();
}

const extractClientIp = (req) => {
  if (req?.ip) return String(req.ip);
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req?.socket?.remoteAddress || 'unknown';
};

const createRateLimiter = ({ windowMs, maxRequests, keyBuilder }) => {
  return (req, res, next) => {
    const now = Date.now();
    const key = keyBuilder(req);
    const current = windows.get(key);

    if (!current || now > current.resetAt) {
      windows.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (current.count >= maxRequests) {
      const retryAfter = Math.ceil((current.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(retryAfter, 1)));
      return res.status(429).json({ msg: 'Too many requests. Please try again later.' });
    }

    current.count += 1;
    windows.set(key, current);
    return next();
  };
};

const globalRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 600,
  keyBuilder: (req) => `global:${extractClientIp(req)}`,
});

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  keyBuilder: (req) => `auth:${extractClientIp(req)}`,
});

module.exports = {
  createRateLimiter,
  extractClientIp,
  globalRateLimiter,
  authRateLimiter,
};
