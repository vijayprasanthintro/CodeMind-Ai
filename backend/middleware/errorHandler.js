const env = require('../config/env');
const logger = require('../utils/logger');
const ApiError = require('../utils/ApiError');

function normalizeError(error) {
  if (error instanceof ApiError) return error;

  if (error.name === 'ValidationError' && error.errors) {
    const details = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message
    }));
    return new ApiError(422, 'Validation failed', { code: 'VALIDATION_ERROR', details });
  }

  if (error.name === 'CastError') {
    return new ApiError(400, `Invalid value for ${error.path}`, { code: 'INVALID_ID' });
  }

  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || error.keyValue || {})[0] || 'field';
    return new ApiError(409, `A record with this ${field} already exists`, { code: 'DUPLICATE_KEY' });
  }

  if (error.name === 'MulterError') {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'The uploaded file is too large'
        : `Upload failed: ${error.message}`;
    return new ApiError(400, message, { code: 'UPLOAD_ERROR' });
  }

  if (error.type === 'entity.parse.failed') {
    return new ApiError(400, 'Malformed JSON request body', { code: 'INVALID_JSON' });
  }

  return error;
}

// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  const normalized = normalizeError(error);
  const statusCode = normalized.statusCode || 500;

  if (statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl} - ${normalized.message}`, normalized.stack);
  }

  const body = {
    success: false,
    error: {
      message: statusCode >= 500 && env.isProduction ? 'Something went wrong on our side' : normalized.message,
      code: normalized.code || 'INTERNAL_ERROR'
    }
  };

  if (normalized.details) body.error.details = normalized.details;
  if (!env.isProduction && statusCode >= 500) body.error.stack = normalized.stack;

  res.status(statusCode).json(body);
}

module.exports = errorHandler;
