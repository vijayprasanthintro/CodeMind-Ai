const express = require('express');
const architectureController = require('../controllers/architectureController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { repositoryIdParamAlt } = require('../validators/repositoryValidators');

const router = express.Router();

router.use(protect);

router.get('/:repositoryId', repositoryIdParamAlt, validate, architectureController.get);
router.post('/:repositoryId/generate', repositoryIdParamAlt, validate, architectureController.generate);

module.exports = router;
