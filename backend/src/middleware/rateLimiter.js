/**
 * Rate Limiting Middleware
 * Global: 100 req/15min per IP
 * Debate: 5 debates/hour per user
 */

const rateLimit = require('express-rate-limit');
const { getRedis } = require('../db/redis');
const { RateLimitError } = require('../utils/errors');

// Global rate limiter: 100 requests per 15 minutes per IP
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: {
    error: 'Too many requests',
    code: 'RATE_LIMIT_EXCEEDED',
    retryAfter: 900
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next, options) => {
    res.status(429).json(options.message);
  }
});

// Debate rate limiter: 5 debates per hour per user
const debateLimiter = async (req, res, next) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return next(new RateLimitError('Authentication required'));
    }

    const redis = await getRedis();
    const key = `ratelimit:debate:${userId}`;
    
    const current = await redis.get(key);
    const count = current ? parseInt(current, 10) : 0;

    if (count >= 5) {
      const ttl = await redis.ttl(key);
      return res.status(429).json({
        error: 'Debate rate limit exceeded',
        code: 'DEBATE_RATE_LIMIT',
        message: 'Maximum 5 debates per hour. Please try again later.',
        retryAfter: ttl
      });
    }

    // Increment counter
    const pipeline = redis.multi();
    pipeline.incr(key);
    pipeline.expire(key, 3600); // 1 hour
    await pipeline.exec();

    next();
  } catch (error) {
    next(error);
  }
};

// Stricter auth rate limiter: 10 requests per 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  message: {
    error: 'Too many authentication attempts',
    code: 'AUTH_RATE_LIMIT',
    retryAfter: 900
  },
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = {
  globalLimiter,
  debateLimiter,
  authLimiter
};
