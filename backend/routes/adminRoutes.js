const express = require('express');
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  listUsersValidator,
  updateUserValidator,
  activityQueryValidator,
  analyticsQueryValidator,
  projectQueryValidator,
  analysisQueryValidator,
  updateDesignValidator
} = require('../validators/adminValidators');
const adminAuditQueryValidator = require('../validators/adminAuditQueryValidator');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/session', adminController.session);
router.get('/summary', adminController.summary);
router.get('/ai-usage', adminController.aiUsage);
router.get('/system/health', adminController.systemHealth);
router.get('/security', adminController.security);
router.get('/analytics', analyticsQueryValidator, validate, adminController.analytics);
router.get('/settings', adminController.platformSettings);
router.get('/projects', projectQueryValidator, validate, adminController.projects);
router.get('/projects/:id', adminController.projectDetail);
router.patch('/projects/:id', adminController.archiveProject);
router.get('/analysis', analysisQueryValidator, validate, adminController.analysis);
router.get('/users', listUsersValidator, validate, adminController.users);
router.get('/users/:id', adminController.userDetail);
router.patch('/users/:id', updateUserValidator, validate, adminController.updateUserRole);
router.delete('/users/:id', adminController.deleteUser);
router.get('/activity', activityQueryValidator, validate, adminController.activity);
router.get('/audit-logs', adminAuditQueryValidator, validate, adminController.auditLogs);
router.get('/design', adminController.designSettings);
router.put('/design', updateDesignValidator, validate, adminController.updateDesign);
router.post('/design/reset', adminController.resetDesign);

module.exports = router;
