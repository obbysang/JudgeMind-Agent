/**
 * Global Error Handler
 * Returns structured JSON errors, logs full details server-side only
 */

const { logger } = require('../utils/logger');

function errorHandler(err, req, res, next) {
  // Log full error details server-side
  logger.error('Request error', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    userId: req.userId
  });

  // Operational errors (expected) - return structured response
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      details: err.details || undefined
    });
  }

  // Programming or unknown errors - generic message
  const isDevelopment = process.env.NODE_ENV !== 'production';
  
  res.status(500).json({
    error: isDevelopment ? err.message : 'Internal server error',
    code: 'INTERNAL_ERROR',
    ...(isDevelopment && { stack: err.stack })
  });
}

module.exports = { errorHandler };
