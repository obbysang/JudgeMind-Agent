/**
 * Auth Routes
 * POST /api/auth/register
 * POST /api/auth/login
 * POST /api/auth/refresh
 * POST /api/auth/logout
 */

const express = require('express');
const bcrypt = require('bcrypt');
const { query } = require('../db/postgres');
const { 
  generateAccessToken, 
  generateRefreshToken, 
  verifyRefreshToken,
  revokeRefreshToken,
  requireAuth,
  setRefreshCookie,
  clearRefreshCookie
} = require('../middleware/auth');
const { validate, registerSchema, loginSchema } = require('../middleware/validate');
const { sanitizeBody } = require('../middleware/sanitize');
const { authLimiter } = require('../middleware/rateLimiter');
const { ConflictError, AuthenticationError } = require('../utils/errors');
const { logger, sanitizeLog } = require('../utils/logger');

const router = express.Router();
const SALT_ROUNDS = 12;

/**
 * POST /api/auth/register
 * Create new account
 */
router.post('/register', 
  authLimiter,
  sanitizeBody(['email']),
  validate(registerSchema),
  async (req, res, next) => {
    try {
      const { email, password } = req.validatedBody;

      // Check if user exists
      const existing = await query(
        'SELECT id FROM users WHERE email = $1',
        [email]
      );

      if (existing.rows.length > 0) {
        throw new ConflictError('Email already registered');
      }

      // Hash password
      const pwHash = await bcrypt.hash(password, SALT_ROUNDS);

      // Create user
      const result = await query(
        'INSERT INTO users (email, pw_hash) VALUES ($1, $2) RETURNING id, email, created_at',
        [email, pwHash]
      );

      const user = result.rows[0];
      logger.info('User registered', { userId: user.id });

      // Generate tokens
      const accessToken = generateAccessToken(user.id, user.email);
      const refreshToken = await generateRefreshToken(user.id);

      setRefreshCookie(res, refreshToken);

      res.status(201).json({
        user: {
          id: user.id,
          email: user.email,
          createdAt: user.created_at
        },
        accessToken
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/auth/login
 * Authenticate and return tokens
 */
router.post('/login',
  authLimiter,
  sanitizeBody(['email']),
  validate(loginSchema),
  async (req, res, next) => {
    try {
      const { email, password } = req.validatedBody;

      // Find user
      const result = await query(
        'SELECT id, email, pw_hash FROM users WHERE email = $1',
        [email]
      );

      if (result.rows.length === 0) {
        throw new AuthenticationError('Invalid credentials');
      }

      const user = result.rows[0];

      // Verify password
      const valid = await bcrypt.compare(password, user.pw_hash);
      if (!valid) {
        throw new AuthenticationError('Invalid credentials');
      }

      logger.info('User logged in', { userId: user.id });

      // Generate tokens
      const accessToken = generateAccessToken(user.id, user.email);
      const refreshToken = await generateRefreshToken(user.id);

      setRefreshCookie(res, refreshToken);

      res.json({
        user: {
          id: user.id,
          email: user.email
        },
        accessToken
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/auth/refresh
 * Refresh access token using refresh token
 */
router.post('/refresh', async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refreshToken;
    
    if (!refreshToken) {
      throw new AuthenticationError('Refresh token required');
    }

    const decoded = await verifyRefreshToken(refreshToken);
    
    // Get user info
    const result = await query(
      'SELECT id, email FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      throw new AuthenticationError('User not found');
    }

    const user = result.rows[0];

    // Generate new tokens
    const newAccessToken = generateAccessToken(user.id, user.email);
    const newRefreshToken = await generateRefreshToken(user.id);

    setRefreshCookie(res, newRefreshToken);

    res.json({
      accessToken: newAccessToken
    });
  } catch (error) {
    clearRefreshCookie(res);
    next(error);
  }
});

/**
 * POST /api/auth/logout
 * Invalidate refresh token
 */
router.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await revokeRefreshToken(req.userId);
    clearRefreshCookie(res);
    
    logger.info('User logged out', { userId: req.userId });
    
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
