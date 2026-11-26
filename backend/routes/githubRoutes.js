const express = require('express');
const githubController = require('../controllers/githubController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/status', githubController.status);
router.get('/account', githubController.account);
router.get('/repos', githubController.repositories);
router.get('/repos/:owner/:repo/branches', githubController.branches);
router.get('/repos/:owner/:repo', githubController.repositoryDetail);

module.exports = router;
