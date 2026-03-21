/**
 * Provider Routes
 * GET /api/providers - List supported LLM providers
 * POST /api/providers/validate - Test an API key
 */

const express = require('express');
const { getSupportedProviders, validateApiKey } = require('../llm/adapter');
const { requireAuth } = require('../middleware/auth');
const { validate, validateKeySchema } = require('../middleware/validate');

const router = express.Router();

/**
 * GET /api/providers
 * List supported LLM providers and their models
 */
router.get('/', requireAuth, (req, res) => {
  const providers = getSupportedProviders();
  res.json({ providers });
});

/**
 * POST /api/providers/validate
 * Test an API key before saving
 */
router.post('/validate',
  requireAuth,
  validate(validateKeySchema),
  async (req, res, next) => {
    try {
      const { provider, apiKey, model, baseUrl } = req.validatedBody;

      const result = await validateApiKey(provider, apiKey, model, baseUrl);

      if (result.valid) {
        res.json({
          valid: true,
          message: 'API key is valid',
          testResponse: result.response
        });
      } else {
        res.status(400).json({
          valid: false,
          message: 'API key validation failed',
          error: result.error
        });
      }
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
