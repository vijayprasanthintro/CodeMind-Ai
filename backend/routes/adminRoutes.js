const express = require('express');
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  listUsersValidator,
  updateUserValidator,
  activityQueryValidator,
  auditQueryValidator,
  updateDesignValidator
} = require('../validators/adminValidators');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/summary', adminController.summary);
router.get('/users', listUsersValidator, validate, adminController.users);
router.get('/users/:id', adminController.userDetail);
router.patch('/users/:id', updateUserValidator, validate, adminController.updateUserRole);
router.get('/activity', activityQueryValidator, validate, adminController.activity);
router.get('/audit-logs', auditQueryValidator, validate, adminController.auditLogs);
router.get('/design', adminController.designSettings);
router.put('/design', updateDesignValidator, validate, adminController.updateDesign);
router.post('/design/reset', adminController.resetDesign);

module.exports = router;
