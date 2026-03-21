/**
 * Zod Validation Middleware
 * Schema validation for all request bodies
 */

const { z } = require('zod');
const { ValidationError } = require('../utils/errors');

/**
 * Create validation middleware from Zod schema
 */
function validate(schema) {
  return async (req, res, next) => {
    try {
      const validated = await schema.parseAsync(req.body);
      req.validatedBody = validated;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const details = error.errors.map(e => ({
          path: e.path.join('.'),
          message: e.message
        }));
        return next(new ValidationError('Validation failed', details));
      }
      next(error);
    }
  };
}

// Auth schemas
const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password too long')
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[a-z]/, 'Password must contain a lowercase letter')
    .regex(/[0-9]/, 'Password must contain a number')
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password required')
});

// Debate schemas
const startDebateSchema = z.object({
  proposal: z.string()
    .min(10, 'Proposal must be at least 10 characters')
    .max(5000, 'Proposal must be under 5000 characters'),
  agentConfigs: z.object({
    investor: z.object({
      provider: z.enum(['claude', 'openai', 'gemini', 'mistral', 'custom']),
      model: z.string().min(1),
      keyEnc: z.string().min(1),
      iv: z.string().min(1),
      baseUrl: z.string().optional()
    }),
    engineer: z.object({
      provider: z.enum(['claude', 'openai', 'gemini', 'mistral', 'custom']),
      model: z.string().min(1),
      keyEnc: z.string().min(1),
      iv: z.string().min(1),
      baseUrl: z.string().optional()
    }),
    ethicist: z.object({
      provider: z.enum(['claude', 'openai', 'gemini', 'mistral', 'custom']),
      model: z.string().min(1),
      keyEnc: z.string().min(1),
      iv: z.string().min(1),
      baseUrl: z.string().optional()
    }),
    enduser: z.object({
      provider: z.enum(['claude', 'openai', 'gemini', 'mistral', 'custom']),
      model: z.string().min(1),
      keyEnc: z.string().min(1),
      iv: z.string().min(1),
      baseUrl: z.string().optional()
    }),
    skeptic: z.object({
      provider: z.enum(['claude', 'openai', 'gemini', 'mistral', 'custom']),
      model: z.string().min(1),
      keyEnc: z.string().min(1),
      iv: z.string().min(1),
      baseUrl: z.string().optional()
    }),
    synthesizer: z.object({
      provider: z.enum(['claude', 'openai', 'gemini', 'mistral', 'custom']),
      model: z.string().min(1),
      keyEnc: z.string().min(1),
      iv: z.string().min(1),
      baseUrl: z.string().optional()
    })
  })
});

// Provider schemas
const validateKeySchema = z.object({
  provider: z.enum(['claude', 'openai', 'gemini', 'mistral', 'custom']),
  apiKey: z.string().min(1, 'API key required'),
  model: z.string().optional(),
  baseUrl: z.string().optional()
});

// User settings schema
const updateSettingsSchema = z.object({
  theme: z.enum(['light', 'dark']).optional(),
  defaultAgentConfig: z.object({
    provider: z.enum(['claude', 'openai', 'gemini', 'mistral', 'custom']),
    model: z.string()
  }).optional()
}).strict();

// UUID param schema
const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid ID format')
});

module.exports = {
  validate,
  registerSchema,
  loginSchema,
  startDebateSchema,
  validateKeySchema,
  updateSettingsSchema,
  uuidParamSchema
};
