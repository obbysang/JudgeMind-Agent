/**
 * PostgreSQL Client
 * Persistent storage for users, debates, and encrypted keys
 */

const { Pool } = require('pg');
const { logger } = require('../utils/logger');

let pool = null;

function getPool() {
  if (!pool) {
    const databaseUrl = process.env.DATABASE_URL;
    
    if (!databaseUrl) {
      throw new Error('DATABASE_URL environment variable is required');
    }

    pool = new Pool({
      connectionString: databaseUrl,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000
    });

    pool.on('error', (err) => {
      logger.error('PostgreSQL pool error:', err.message);
    });

    pool.on('connect', () => {
      logger.info('PostgreSQL connected');
    });
  }

  return pool;
}

async function query(text, params) {
  const client = await getPool().connect();
  try {
    const start = Date.now();
    const result = await client.query(text, params);
    const duration = Date.now() - start;
    
    if (duration > 100) {
      logger.warn('Slow query', { duration, query: text.substring(0, 100) });
    }
    
    return result;
  } finally {
    client.release();
  }
}

async function transaction(callback) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

// Migration SQL
const MIGRATIONS = `
-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  pw_hash TEXT NOT NULL,
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Debates table
CREATE TABLE IF NOT EXISTS debates (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  proposal TEXT NOT NULL,
  transcript JSONB NOT NULL,
  verdict JSONB NOT NULL,
  agent_config JSONB NOT NULL,
  share_token TEXT UNIQUE,
  share_exp TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for debates
CREATE INDEX IF NOT EXISTS idx_debates_user_created 
  ON debates(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_debates_proposal_search 
  ON debates USING GIN(to_tsvector('english', proposal));

CREATE INDEX IF NOT EXISTS idx_debates_share_token 
  ON debates(share_token) WHERE share_token IS NOT NULL;

-- Encrypted LLM keys table
CREATE TABLE IF NOT EXISTS user_keys (
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  key_enc TEXT NOT NULL,
  iv TEXT NOT NULL,
  model TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, provider)
);

-- Index for user keys
CREATE INDEX IF NOT EXISTS idx_user_keys_user 
  ON user_keys(user_id);
`;

async function runMigrations() {
  logger.info('Running database migrations...');
  await query(MIGRATIONS);
  logger.info('Migrations complete');
}

module.exports = {
  getPool,
  query,
  transaction,
  closePool,
  runMigrations
};
