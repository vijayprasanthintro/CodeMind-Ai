const { body } = require('express-validator');
const { passwordRule } = require('./authValidators');

const updateSettingsValidator = [
  body('name').optional().trim().isLength({ min: 2, max: 60 }),
  body('email').optional().trim().isEmail().normalizeEmail(),
  body('theme').optional().isIn(['dark', 'light', 'system']),
  body('currentPassword').optional().isString().isLength({ max: 128 }),
  body('newPassword').optional().isString().isLength({ min: 8, max: 128 }),
  body('ai.provider').optional().isIn(['openai', 'ollama', 'custom', 'none']),
  body('ai.baseUrl').optional().isString().trim().isLength({ max: 300 }),
  body('ai.model').optional().isString().trim().isLength({ max: 120 }),
  body('ai.embeddingModel').optional().isString().trim().isLength({ max: 120 }),
  body('ai.apiKey').optional().isString().isLength({ max: 600 }),
  body('ai.temperature').optional().isFloat({ min: 0, max: 1.5 }).toFloat(),
  body('ai.maxTokens').optional().isInt({ min: 128, max: 8000 }).toInt(),
  body('ai.embeddingEnabled').optional().isBoolean().toBoolean(),
  body('ai.clearApiKey').optional().isBoolean().toBoolean(),
  body('githubToken').optional().isString().isLength({ max: 600 }),
  body('disconnectGithub').optional().isBoolean().toBoolean(),
  body('notifications.indexingAlerts').optional().isBoolean().toBoolean(),
  body('notifications.productUpdates').optional().isBoolean().toBoolean(),
  body('notifications.weeklyDigest').optional().isBoolean().toBoolean()
];

const passwordChangeValidator = [
  body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
  passwordRule('newPassword')
];

module.exports = { updateSettingsValidator, passwordChangeValidator };
