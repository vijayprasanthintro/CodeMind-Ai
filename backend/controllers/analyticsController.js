const asyncHandler = require('../utils/asyncHandler');
const { getWorkspaceAnalytics } = require('../services/analyticsService');

const workspace = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getWorkspaceAnalytics({ ...req.query, userId: req.user._id }) });
});

module.exports = { workspace };
