/**
 * Redis Client
 * Session storage, rate limiting, and debate state management
 */

const { createClient } = require('redis');
const { logger } = require('../utils/logger');

let client = null;

async function connectRedis() {
  if (client) return client;

  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  
  client = createClient({
    url: redisUrl,
    socket: {
      reconnectStrategy: (retries) => {
        if (retries > 10) {
          logger.error('Redis max reconnection attempts reached');
          return new Error('Max reconnection attempts reached');
        }
        return Math.min(retries * 100, 3000);
      }
    }
  });

  client.on('error', (err) => {
    logger.error('Redis error:', err.message);
  });

  client.on('connect', () => {
    logger.info('Redis connected');
  });

  await client.connect();
  return client;
}

async function getRedis() {
  if (!client) {
    return connectRedis();
  }
  return client;
}

async function disconnectRedis() {
  if (client) {
    await client.quit();
    client = null;
  }
}

// Key patterns (as per blueprint)
const KEYS = {
  debateStatus: (id) => `debate:${id}:status`,
  debateTranscript: (id) => `debate:${id}:transcript`,
  debateConfig: (id) => `debate:${id}:config`,
  debateComplete: (id) => `debate:${id}:complete`,
  rateLimitDebate: (userId) => `ratelimit:debate:${userId}`,
  shareToken: (token) => `share:${token}`,
  authRefresh: (userId) => `auth:refresh:${userId}`
};

// TTL values (in seconds)
const TTL = {
  debate: 7200,        // 2 hours
  rateLimit: 3600,     // 1 hour
  share: 604800,       // 7 days
  refresh: 2592000     // 30 days
};

module.exports = {
  connectRedis,
  getRedis,
  disconnectRedis,
  KEYS,
  TTL
};
