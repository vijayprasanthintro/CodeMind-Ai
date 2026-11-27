const { body, param, query } = require('express-validator');

const chatValidator = [
  body('repositoryId').isMongoId().withMessage('A valid repository is required'),
  body('message').isString().trim().isLength({ min: 2, max: 4000 }).withMessage('Message must be 2-4000 characters'),
  body('conversationId').optional({ nullable: true }).isMongoId().withMessage('Invalid conversation id')
];

const explainFileValidator = [
  body('repositoryId').isMongoId().withMessage('A valid repository is required'),
  body('path').isString().trim().isLength({ min: 1, max: 500 }),
  body('question').optional().isString().isLength({ max: 500 })
];

const generateTestsValidator = [
  body('repositoryId').isMongoId().withMessage('A valid repository is required'),
  body('path').isString().trim().isLength({ min: 1, max: 500 }),
  body('framework').optional().isIn(['jest', 'vitest']).withMessage('Framework must be jest or vitest')
];

const impactAnalysisValidator = [
  body('repositoryId').isMongoId().withMessage('A valid repository is required'),
  body('path').isString().trim().isLength({ min: 1, max: 500 })
];

const listTestPlansValidator = [
  query('repositoryId').isMongoId().withMessage('A valid repository is required')
];

const conversationIdParam = param('id').isMongoId().withMessage('Invalid conversation id');

const analyseProjectValidator = [
  body('repositoryId').isMongoId().withMessage('A valid repository is required')
];

module.exports = {
  chatValidator,
  explainFileValidator,
  generateTestsValidator,
  listTestPlansValidator,
  impactAnalysisValidator,
  analyseProjectValidator,
  conversationIdParam
};
