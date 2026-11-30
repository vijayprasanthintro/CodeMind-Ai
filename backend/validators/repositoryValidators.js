const { body, param, query } = require('express-validator');

const repositoryIdParam = param('id').isMongoId().withMessage('Invalid repository id');
const repositoryIdParamAlt = param('repositoryId').isMongoId().withMessage('Invalid repository id');

const createRepositoryValidator = [
  body('source').isIn(['zip', 'github']).withMessage('Source must be zip or github'),
  body('name').optional().trim().isLength({ min: 2, max: 120 }).withMessage('Name must be 2-120 characters'),
  body('description').optional().isString().isLength({ max: 500 }),
  body('github.owner').if(body('source').equals('github')).trim().notEmpty().withMessage('GitHub owner is required'),
  body('github.repo').if(body('source').equals('github')).trim().notEmpty().withMessage('GitHub repository is required'),
  body('github.branch').optional().isString().isLength({ max: 200 })
];

const connectGithubValidator = [
  repositoryIdParam,
  body('owner').trim().notEmpty().withMessage('GitHub owner is required'),
  body('repo').trim().notEmpty().withMessage('GitHub repository is required'),
  body('branch').optional().isString().isLength({ max: 200 }),
  body('name').optional().trim().isLength({ min: 2, max: 120 })
];

const listRepositoriesValidator = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().isString().isLength({ max: 120 }),
  query('status').optional().isIn(['all', 'pending', 'queued', 'extracting', 'scanning', 'indexing', 'ready', 'failed'])
];

const filePathQuery = query('path').isString().trim().isLength({ min: 1, max: 500 }).withMessage('A file path is required');

const listFilesValidator = [
  repositoryIdParam,
  query('search').optional().isString().isLength({ max: 200 }),
  query('language').optional().isString().isLength({ max: 40 }),
  query('layer').optional().isIn(['frontend', 'backend', 'database', 'shared', 'docs', 'config', 'other']),
  query('limit').optional().isInt({ min: 1, max: 5000 }).toInt()
];

const fileContentValidator = [repositoryIdParam, filePathQuery];

const fileSearchValidator = [
  repositoryIdParam,
  query('q').isString().trim().isLength({ min: 2, max: 200 }).withMessage('Search query must be 2-200 characters')
];

const relationshipsValidator = [
  repositoryIdParam,
  query('path').optional().isString().trim().isLength({ min: 1, max: 500 }),
  query('depth').optional().isInt({ min: 1, max: 4 }).toInt()
];

module.exports = {
  repositoryIdParam,
  repositoryIdParamAlt,
  createRepositoryValidator,
  connectGithubValidator,
  listRepositoriesValidator,
  listFilesValidator,
  fileContentValidator,
  fileSearchValidator,
  relationshipsValidator
};
