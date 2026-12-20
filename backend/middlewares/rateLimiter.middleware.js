/**
 * Lightweight In-Memory Rate Limiter Middleware for SRM Campus OS
 * Protects AI and computation-heavy endpoints against spam, automated abuse, and DoS.
 */

const { logEvent } = require("../services/observability");

function createRateLimiter({
  windowMs = 60 * 1000, // 1 minute default
  maxRequests = 30, // max 30 requests per minute
  message = "Too many requests. Please slow down.",
  keyGenerator = (req) => req.user?.id ? `user_${req.user.id}` : (req.ip || "unknown_ip"),
} = {}) {
  const requestHits = new Map();

  // Periodic cleanup of stale records every 2 minutes
  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, record] of requestHits.entries()) {
      if (now - record.resetTime > windowMs) {
        requestHits.delete(key);
      }
    }
  }, 2 * 60 * 1000);

  // Unref so it doesn't hold open process in tests
  if (cleanupInterval.unref) cleanupInterval.unref();

  return function rateLimiter(req, res, next) {
    const key = keyGenerator(req);
    const now = Date.now();

    let record = requestHits.get(key);
    if (!record || now > record.resetTime) {
      record = {
        count: 1,
        resetTime: now + windowMs,
      };
      requestHits.set(key, record);
    } else {
      record.count += 1;
    }

    const remaining = Math.max(0, maxRequests - record.count);
    const resetSeconds = Math.ceil((record.resetTime - now) / 1000);

    res.setHeader("X-RateLimit-Limit", maxRequests);
    res.setHeader("X-RateLimit-Remaining", remaining);
    res.setHeader("X-RateLimit-Reset", resetSeconds);

    if (record.count > maxRequests) {
      res.setHeader("Retry-After", resetSeconds);

      logEvent("RATE_LIMIT_EXCEEDED", {
        key,
        path: req.originalUrl || req.url,
        requestCount: record.count,
        limit: maxRequests,
      });

      return res.status(429).json({
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message,
          retryAfterSeconds: resetSeconds,
        },
      });
    }

    next();
  };
}

module.exports = {
  createRateLimiter,
};
