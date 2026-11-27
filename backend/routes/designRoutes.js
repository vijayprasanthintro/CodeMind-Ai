const express = require('express');
const designController = require('../controllers/designController');

const router = express.Router();

// Public so the landing, login and registration pages can render the same
// platform theme before a user is authenticated. Safe tokens only.
router.get('/theme', designController.publicTheme);

module.exports = router;
