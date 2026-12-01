const { query } = require('express-validator');

// Kept separate from the shared adminValidators module so existing callers keep
// their original query rules while /api/admin/audit-logs gains precise filters.
const adminAuditQueryValidator = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('action').optional().isString().trim().isLength({ min: 1, max: 80 }),
  query('admin').optional().isMongoId().withMessage('Invalid admin id'),
  query('targetUser').optional().isMongoId().withMessage('Invalid target user id'),
  query('from').optional().isISO8601().toDate(),
  query('to').optional().isISO8601().toDate()
];

module.exports = adminAuditQueryValidator;
