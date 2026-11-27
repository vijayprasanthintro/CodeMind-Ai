const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { analyticsQueryValidator } = require('../validators/adminValidators');

const router = express.Router();

router.use(protect);
router.get('/workspace', analyticsQueryValidator, validate, analyticsController.workspace);

module.exports = router;
