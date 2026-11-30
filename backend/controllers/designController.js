const asyncHandler = require('../utils/asyncHandler');
const { getPlatformTheme } = require('../services/themeService');

const publicTheme = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await getPlatformTheme() });
});

module.exports = { publicTheme };
