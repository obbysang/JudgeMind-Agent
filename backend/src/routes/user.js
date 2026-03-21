/**
 * User Routes
 * GET /api/user/settings - Get user preferences + saved keys
 * PUT /api/user/settings - Update preferences
 * POST /api/user/keys - Save LLM API key
 * DELETE /api/user/keys/:provider - Delete LLM API key
 */

const express = require('express');
const { query } = require('../db/postgres');
const { Encryption } = require('../utils/encryption');
const { requireAuth } = require('../middleware/auth');
const { validate, updateSettingsSchema } = require('../middleware/validate');
const { NotFoundError } = require('../utils/errors');
const { logger } = require('../utils/logger');

const router = express.Router();
const encryption = new Encryption();

/**
 * GET /api/user/settings
 * Get user preferences and saved keys (masked)
 */
router.get('/settings', requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId;

    // Get user settings
    const userResult = await query(
      'SELECT settings FROM users WHERE id = $1',
      [userId]
    );

    if (userResult.rows.length === 0) {
      throw new NotFoundError('User');
    }

    // Get saved keys (without actual key values)
    const keysResult = await query(
      'SELECT provider, model, created_at, updated_at FROM user_keys WHERE user_id = $1',
      [userId]
    );

    const keys = keysResult.rows.map(row => ({
      provider: row.provider,
      model: row.model,
      hasKey: true,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));

    res.json({
      settings: userResult.rows[0].settings || {},
      keys
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/user/settings
 * Update user preferences
 */
router.put('/settings',
  requireAuth,
  validate(updateSettingsSchema),
  async (req, res, next) => {
    try {
      const userId = req.userId;
      const updates = req.validatedBody;

      // Get current settings
      const current = await query(
        'SELECT settings FROM users WHERE id = $1',
        [userId]
      );

      const settings = { ...current.rows[0].settings, ...updates };

      await query(
        'UPDATE users SET settings = $1 WHERE id = $2',
        [JSON.stringify(settings), userId]
      );

      logger.info('User settings updated', { userId });

      res.json({ settings });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/user/keys
 * Save or update LLM API key
 */
router.post('/keys', requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId;
    const { provider, apiKey, model } = req.body;

    if (!provider || !apiKey) {
      return res.status(400).json({
        error: 'Provider and API key required'
      });
    }

    // Encrypt the API key
    const encrypted = encryption.encrypt(apiKey);

    // Upsert key
    await query(
      `INSERT INTO user_keys (user_id, provider, key_enc, iv, model, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (user_id, provider)
       DO UPDATE SET key_enc = $3, iv = $4, model = $5, updated_at = NOW()`,
      [userId, provider, encrypted.keyEnc, encrypted.iv, model || null]
    );

    logger.info('API key saved', { userId, provider });

    res.json({
      message: 'API key saved',
      provider,
      model: model || null
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/user/keys/:provider
 * Delete LLM API key
 */
router.delete('/keys/:provider', requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId;
    const { provider } = req.params;

    const result = await query(
      'DELETE FROM user_keys WHERE user_id = $1 AND provider = $2 RETURNING provider',
      [userId, provider]
    );

    if (result.rows.length === 0) {
      throw new NotFoundError('API key');
    }

    logger.info('API key deleted', { userId, provider });

    res.json({ message: 'API key deleted' });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/user/change-password
 * Change user password
 */
router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        error: 'Current password and new password required'
      });
    }

    // Get current password hash
    const userResult = await query(
      'SELECT pw_hash FROM users WHERE id = $1',
      [userId]
    );

    const bcrypt = require('bcrypt');
    const valid = await bcrypt.compare(currentPassword, userResult.rows[0].pw_hash);

    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const newHash = await bcrypt.hash(newPassword, 12);

    await query(
      'UPDATE users SET pw_hash = $1 WHERE id = $2',
      [newHash, userId]
    );

    logger.info('Password changed', { userId });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/user/account
 * Delete user account and all data
 */
router.delete('/account', requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId;

    await query('DELETE FROM users WHERE id = $1', [userId]);

    logger.info('User account deleted', { userId });

    res.json({ message: 'Account deleted' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
