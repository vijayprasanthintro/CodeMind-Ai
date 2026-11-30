const express = require('express');
const aiController = require('../controllers/aiController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { aiLimiter } = require('../middleware/rateLimiters');
const {
  chatValidator,
  explainFileValidator,
  generateTestsValidator,
  listTestPlansValidator,
  impactAnalysisValidator,
  analyseProjectValidator,
  conversationIdParam
} = require('../validators/aiValidators');

const router = express.Router();

router.use(protect);
router.use(aiLimiter);

router.post('/chat', chatValidator, validate, aiController.chat);
router.get('/conversations', aiController.listConversations);
router.get('/conversations/:id', conversationIdParam, validate, aiController.getConversation);
router.delete('/conversations/:id', conversationIdParam, validate, aiController.deleteConversation);
router.post('/explain-file', explainFileValidator, validate, aiController.explainFile);
router.post('/analyse-project', analyseProjectValidator, validate, aiController.analyseProject);
router.post('/generate-tests', generateTestsValidator, validate, aiController.generateTests);
router.get('/test-plans', listTestPlansValidator, validate, aiController.listTestPlans);
router.post('/impact-analysis', impactAnalysisValidator, validate, aiController.impactAnalysis);

module.exports = router;
