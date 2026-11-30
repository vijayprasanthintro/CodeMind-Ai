const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeValue(value, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeValue(item, depth + 1));
  if (typeof value !== 'object') return value;

  const output = {};
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    if (key.startsWith('$') || key.includes('.')) continue;
    output[key] = sanitizeValue(value[key], depth + 1);
  }
  return output;
}

/**
 * Protects against NoSQL operator injection and prototype pollution.
 * Replaces body/params/query with sanitized copies.
 */
function sanitizeRequest(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params);
  }
  if (req.query && typeof req.query === 'object') {
    const cleanQuery = sanitizeValue(req.query);
    try {
      req.query = cleanQuery;
    } catch (error) {
      Object.defineProperty(req, 'query', { value: cleanQuery, writable: true, configurable: true });
    }
  }
  next();
}

module.exports = { sanitizeRequest, sanitizeValue };
