const express = require('express');
const authController = require('../controllers/authController');
const providerAuthController = require('../controllers/providerAuthController');
const { protect, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimiters');
const {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator
} = require('../validators/authValidators');

const router = express.Router();

router.post('/register', authLimiter, registerValidator, validate, authController.register);
router.post('/login', authLimiter, loginValidator, validate, authController.login);
router.post('/admin/login', authLimiter, loginValidator, validate, authController.adminLogin);
router.get('/me', protect, authController.me);
router.post('/logout', optionalAuth, authController.logout);
router.post('/forgot-password', authLimiter, forgotPasswordValidator, validate, authController.forgotPassword);
router.post('/reset-password', authLimiter, resetPasswordValidator, validate, authController.resetPassword);

// Public OAuth login routes. These are separate from the GitHub repository
// integration flow at /api/github/oauth/* and never sit behind protect.
router.get('/google', authLimiter, providerAuthController.googleStart);
router.get('/google/callback', authLimiter, providerAuthController.googleCallback);
router.get('/github', authLimiter, providerAuthController.githubStart);
router.get('/github/callback', authLimiter, providerAuthController.githubCallback);

module.exports = router;
