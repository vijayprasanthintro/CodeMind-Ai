const express = require('express');
const githubController = require('../controllers/githubController');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Public OAuth callback: GitHub redirects the browser here without an
// Authorization header. The signed state parameter identifies the user.
router.get('/oauth/callback', githubController.oauthCallback);

router.use(protect);

router.get('/status', githubController.status);
router.get('/oauth/start', githubController.oauthStart);
router.post('/disconnect', githubController.disconnect);
router.get('/account', githubController.account);
router.get('/repos', githubController.repositories);
router.get('/repos/:owner/:repo/branches', githubController.branches);
router.get('/repos/:owner/:repo', githubController.repositoryDetail);

module.exports = router;
