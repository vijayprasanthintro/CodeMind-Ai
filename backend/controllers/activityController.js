const asyncHandler = require('../utils/asyncHandler');
const { queryEvents, getSummary, dateRange } = require('../services/activityService');

const list = asyncHandler(async (req, res) => {
  // Thread the authenticated user as a non-overridable filter so clients cannot
  // read activity events belonging to another workspace. Resolve the date range
  // once so the result and summary describe exactly the same window.
  const requested = { ...req.query, userId: req.user._id };
  const range = dateRange(requested);
  const options = { ...requested, from: range.start, to: range.end };
  const [result, summary] = await Promise.all([queryEvents(options), getSummary(options)]);
  res.json({ success: true, data: { ...result, summary } });
});

module.exports = { list };
