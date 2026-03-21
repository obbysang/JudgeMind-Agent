/**
 * Input Sanitization Middleware
 * DOMPurify for XSS prevention
 */

const DOMPurify = require('isomorphic-dompurify');

/**
 * Sanitize user input text
 */
function sanitizeText(text) {
  if (typeof text !== 'string') return text;
  
  return DOMPurify.sanitize(text, {
    ALLOWED_TAGS: [], // No HTML allowed
    ALLOWED_ATTR: [],
    KEEP_CONTENT: true
  });
}

/**
 * Middleware: Sanitize request body fields
 */
function sanitizeBody(fields) {
  return (req, res, next) => {
    if (!req.body) return next();

    fields.forEach(field => {
      if (req.body[field] && typeof req.body[field] === 'string') {
        req.body[field] = sanitizeText(req.body[field]);
      }
    });

    next();
  };
}

/**
 * Middleware: Sanitize all string values in body
 */
function sanitizeAll(req, res, next) {
  if (!req.body) return next();

  const sanitizeRecursive = (obj) => {
    if (typeof obj === 'string') {
      return sanitizeText(obj);
    }
    if (Array.isArray(obj)) {
      return obj.map(sanitizeRecursive);
    }
    if (obj && typeof obj === 'object') {
      const sanitized = {};
      for (const [key, value] of Object.entries(obj)) {
        sanitized[key] = sanitizeRecursive(value);
      }
      return sanitized;
    }
    return obj;
  };

  req.body = sanitizeRecursive(req.body);
  next();
}

module.exports = {
  sanitizeText,
  sanitizeBody,
  sanitizeAll
};
