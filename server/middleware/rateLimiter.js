const MAX_TRACKED_IPS = 10000;

/**
 * Creates a lightweight, bounded in-memory rate limiter middleware.
 * @param {{ windowMs?: number, max?: number, message?: string }} options
 */
export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 20,
  message = "Too many requests. Please try again later.",
} = {}) => {
  const hits = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [ip, record] of hits.entries()) {
      if (now > record.resetAt) hits.delete(ip);
    }
  }, Math.min(windowMs, 5 * 60 * 1000)).unref();

  return (req, res, next) => {
    const ip = req.ip || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    const record = hits.get(ip);

    if (!record || now > record.resetAt) {
      if (!record && hits.size >= MAX_TRACKED_IPS) {
        const oldestKey = hits.keys().next().value;
        if (oldestKey) hits.delete(oldestKey);
      }
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }

    record.count += 1;
    if (record.count > max) {
      return res.status(429).json({ error: message });
    }

    return next();
  };
};

