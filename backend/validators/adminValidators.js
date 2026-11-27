const { body, param, query } = require('express-validator');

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

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const tokenFields = ['primary', 'accent', 'background', 'surface', 'surfaceAlt', 'border', 'text', 'muted'];

const updateDesignValidator = [
  body('preset')
    .optional()
    .isIn([
      'premium-dark',
      'premium-light',
      'midnight-blue',
      'aurora',
      'cyber-purple',
      'emerald',
      'minimal-professional'
    ]),
  body('mode').optional().isIn(['dark', 'light']),
  body('tokens').optional().isObject(),
  ...tokenFields.map((field) =>
    body(`tokens.${field}`)
      .optional({ nullable: true })
      .custom((value) => value === '' || value === null || HEX_COLOR.test(String(value)))
      .withMessage(`${field} must be a valid hex color`)
  )
];

module.exports = {
  adminIdParam,
  listUsersValidator,
  updateUserValidator,
  activityQueryValidator,
  auditQueryValidator,
  analyticsQueryValidator,
  updateDesignValidator
};
