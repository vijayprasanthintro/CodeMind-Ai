const express = require('express');
const settingsController = require('../controllers/settingsController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { updateSettingsValidator } = require('../validators/settingsValidators');

const router = express.Router();

router.use(protect);

router.get('/', settingsController.getSettings);
router.put('/', updateSettingsValidator, validate, settingsController.updateSettings);
router.post('/ai/test', settingsController.testAI);

module.exports = router;
