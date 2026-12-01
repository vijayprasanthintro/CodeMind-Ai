const { body, param, query } = require('express-validator');
const {
  DERIVED_THEME_TOKEN_KEYS,
  PLATFORM_THEME_PRESETS,
  THEME_MODES,
  THEME_TOKEN_KEYS
} = require('../config/themePresets');

const adminIdParam = param('id').isMongoId().withMessage('Invalid user id');

const listUsersValidator = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().isString().isLength({ max: 120 }),
  query('role').optional().isIn(['all', 'user', 'admin']),
  query('status').optional().isIn(['all', 'active', 'inactive'])
];

const updateUserValidator = [
  adminIdParam,
  body('role').optional().isIn(['user', 'admin']).withMessage('Role must be user or admin'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
];

const activityQueryValidator = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('category')
    .optional()
    .isIn(['all', 'auth', 'repository', 'indexing', 'ai', 'testing', 'architecture', 'github', 'account', 'admin']),
  query('status').optional().isIn(['all', 'success', 'failed', 'info', 'warning']),
  query('days').optional().isInt({ min: 1, max: 365 }).toInt(),
  query('from').optional().isISO8601().toDate(),
  query('to').optional().isISO8601().toDate(),
  query('search').optional().isString().isLength({ max: 120 }),
  query('userId').optional().isMongoId()
];

const auditQueryValidator = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt()
];

const analyticsQueryValidator = [
  query('days').optional().isInt({ min: 1, max: 365 }).toInt(),
  query('from').optional().isISO8601().toDate(),
  query('to').optional().isISO8601().toDate()
];

const projectQueryValidator = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().isString().isLength({ max: 120 }),
  query('status').optional().isIn(['all', 'ready', 'failed', 'pending', 'queued', 'indexing']),
  query('source').optional().isIn(['all', 'zip', 'github'])
];

const analysisQueryValidator = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().isString().isLength({ max: 120 }),
  query('type').optional().isIn(['all', 'conversation', 'architecture', 'test-plan']),
  query('days').optional().isInt({ min: 1, max: 365 }).toInt(),
  query('from').optional().isISO8601().toDate(),
  query('to').optional().isISO8601().toDate()
];

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const tokenFields = THEME_TOKEN_KEYS;
const roundTripTokenFields = [...THEME_TOKEN_KEYS, ...DERIVED_THEME_TOKEN_KEYS];
const themeIds = Object.keys(PLATFORM_THEME_PRESETS);

const updateDesignValidator = [
  body('preset')
    .optional()
    .isIn(themeIds)
    .withMessage('preset must be one of the published design identities'),
  body('mode').optional().isIn(THEME_MODES),
  body('tokens')
    .optional()
    .custom((tokens) => {
      if (!tokens || typeof tokens !== 'object' || Array.isArray(tokens)) {
        throw new Error('tokens must be an object');
      }
      const modeKeys = THEME_MODES.filter((mode) => Object.prototype.hasOwnProperty.call(tokens, mode));
      const flatKeys = Object.keys(tokens).filter((key) => !THEME_MODES.includes(key));
      const validateKeys = (keys) => {
        for (const key of keys) {
          if (!roundTripTokenFields.includes(key)) throw new Error(`Unsupported theme token: ${key}`);
        }
      };
      validateKeys(flatKeys);
      for (const mode of modeKeys) {
        const nested = tokens[mode];
        if (!nested || typeof nested !== 'object' || Array.isArray(nested)) {
          throw new Error(`${mode} tokens must be an object`);
        }
        validateKeys(Object.keys(nested));
      }
      return true;
    }),
  ...tokenFields.map((field) =>
    body(`tokens.${field}`)
      .optional({ nullable: true })
      .custom((value) => value === '' || value === null || HEX_COLOR.test(String(value)))
      .withMessage(`${field} must be a valid hex color`)
  ),
  ...THEME_MODES.flatMap((mode) =>
    tokenFields.map((field) =>
      body(`tokens.${mode}.${field}`)
        .optional({ nullable: true })
        .custom((value) => value === '' || value === null || HEX_COLOR.test(String(value)))
        .withMessage(`${mode}.${field} must be a valid hex color`)
    )
  )
];

module.exports = {
  adminIdParam,
  listUsersValidator,
  updateUserValidator,
  activityQueryValidator,
  auditQueryValidator,
  analyticsQueryValidator,
  projectQueryValidator,
  analysisQueryValidator,
  updateDesignValidator
};
