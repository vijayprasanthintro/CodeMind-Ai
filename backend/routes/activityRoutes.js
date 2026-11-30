const express = require('express');
const activityController = require('../controllers/activityController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { activityQueryValidator } = require('../validators/adminValidators');

const router = express.Router();

router.use(protect);
router.get('/', activityQueryValidator, validate, activityController.list);

module.exports = router;
