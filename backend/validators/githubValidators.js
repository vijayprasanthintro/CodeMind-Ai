const { body, param, query } = require('express-validator');

const githubSegment = (name) =>
  param(name)
    .matches(/^[A-Za-z0-9_.-]{1,100}$/)
    .withMessage(`Invalid GitHub ${name}`);

const publicRepositoryValidator = [githubSegment('owner'), githubSegment('repo')];

const parseUrlValidator = [
  query('url').isString().trim().isLength({ min: 10, max: 500 }).withMessage('A GitHub repository URL is required')
];

const branchesValidator = publicRepositoryValidator;
const repositoryDetailValidator = publicRepositoryValidator;

const connectGithubValidator = [
  body('owner').matches(/^[A-Za-z0-9_.-]{1,100}$/).withMessage('Invalid GitHub owner'),
  body('repo').matches(/^[A-Za-z0-9_.-]{1,100}$/).withMessage('Invalid GitHub repository'),
  body('branch').optional().isString().isLength({ max: 200 }),
  body('name').optional().trim().isLength({ min: 2, max: 120 })
];

module.exports = {
  publicRepositoryValidator,
  parseUrlValidator,
  branchesValidator,
  repositoryDetailValidator,
  connectGithubValidator
};
