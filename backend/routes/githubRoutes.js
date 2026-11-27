const express = require('express');
const githubController = require('../controllers/githubController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  publicRepositoryValidator,
  parseUrlValidator,
  branchesValidator,
  repositoryDetailValidator
} = require('../validators/githubValidators');

const router = express.Router();

// Public OAuth callback: GitHub redirects the browser here without an
// Authorization header. The signed state parameter identifies the user.
router.get('/oauth/callback', githubController.oauthCallback);

router.use(protect);

router.get('/status', githubController.status);
router.get('/oauth/start', githubController.oauthStart);
router.post('/disconnect', githubController.disconnect);
router.get('/parse-url', parseUrlValidator, validate, githubController.parseUrl);
router.get('/account', githubController.account);
router.get('/repos', githubController.repositories);
router.get('/public/:owner/:repo', publicRepositoryValidator, validate, githubController.publicRepository);
router.get('/repos/:owner/:repo/branches', branchesValidator, validate, githubController.branches);
router.get('/repos/:owner/:repo', repositoryDetailValidator, validate, githubController.repositoryDetail);

module.exports = router;
