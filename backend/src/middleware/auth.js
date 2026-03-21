/**
 * Authentication Middleware
 * JWT access tokens (15min) + httpOnly refresh tokens (30d)
 */

const jwt = require('jsonwebtoken');
const { getRedis, KEYS, TTL } = require('../db/redis');
const { AuthenticationError } = require('../utils/errors');
const { logger, sanitizeLog } = require('../utils/logger');

const JWT_SECRET = process.env.JWT_SECRET;
const REFRESH_SECRET = process.env.REFRESH_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
const REFRESH_EXPIRES_IN = process.env.REFRESH_EXPIRES_IN || '30d';

if (!JWT_SECRET || !REFRESH_SECRET) {
  throw new Error('JWT_SECRET and REFRESH_SECRET environment variables are required');
}

/**
 * Generate access token
 */
function generateAccessToken(userId, email) {
  return jwt.sign(
    { userId, email, type: 'access' },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

/**
 * Generate refresh token and store in Redis
 */
async function generateRefreshToken(userId) {
  const refreshToken = jwt.sign(
    { userId, type: 'refresh' },
    REFRESH_SECRET,
    { expiresIn: REFRESH_EXPIRES_IN }
  );

  const redis = await getRedis();
  await redis.set(
    KEYS.authRefresh(userId),
    refreshToken,
    { EX: TTL.refresh }
  );

  return refreshToken;
}

/**
 * Verify access token
 */
function verifyAccessToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.type !== 'access') {
      throw new AuthenticationError('Invalid token type');
    }
    return decoded;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AuthenticationError('Token expired');
    }
    throw new AuthenticationError('Invalid token');
  }
}

/**
 * Verify refresh token
 */
async function verifyRefreshToken(token) {
  try {
    const decoded = jwt.verify(token, REFRESH_SECRET);
    if (decoded.type !== 'refresh') {
      throw new AuthenticationError('Invalid token type');
    }

    // Check if token exists in Redis (not revoked)
    const redis = await getRedis();
    const stored = await redis.get(KEYS.authRefresh(decoded.userId));
    
    if (!stored || stored !== token) {
      throw new AuthenticationError('Token revoked');
    }

    return decoded;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AuthenticationError('Refresh token expired');
    }
    throw new AuthenticationError('Invalid refresh token');
  }
}

/**
 * Revoke refresh token
 */
async function revokeRefreshToken(userId) {
  const redis = await getRedis();
  await redis.del(KEYS.authRefresh(userId));
}

/**
 * Middleware: Require authentication
 */
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AuthenticationError('Bearer token required');
    }

    const token = authHeader.substring(7);
    const decoded = verifyAccessToken(token);

    req.userId = decoded.userId;
    req.userEmail = decoded.email;
    
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Middleware: Optional authentication
 */
async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const decoded = verifyAccessToken(token);
      req.userId = decoded.userId;
      req.userEmail = decoded.email;
    }
    
    next();
  } catch (error) {
    // Don't fail for optional auth
    next();
  }
}

/**
 * Set refresh token cookie
 */
function setRefreshCookie(res, token) {
  const isProduction = process.env.NODE_ENV === 'production';
  
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    path: '/api/auth/refresh'
  });
}

/**
 * Clear refresh token cookie
 */
function clearRefreshCookie(res) {
  res.clearCookie('refreshToken', {
    httpOnly: true,
    path: '/api/auth/refresh'
  });
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  revokeRefreshToken,
  requireAuth,
  optionalAuth,
  setRefreshCookie,
  clearRefreshCookie
};
