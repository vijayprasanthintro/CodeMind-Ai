const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { findOwnedRepository } = require('../services/repositoryService');
const { generateArchitectureReport, getLatestReport } = require('../architecture/reportService');

const get = asyncHandler(async (req, res) => {
  const repository = await findOwnedRepository(req.user._id, req.params.repositoryId);
  const report = await getLatestReport(repository._id);

  if (!report) {
    throw new ApiError(404, 'No architecture report exists yet for this repository', {
      code: 'REPORT_NOT_FOUND'
    });
  }

  res.json({
    success: true,
    data: {
      report,
      repository: {
        id: repository._id,
        name: repository.name,
        status: repository.status,
        stats: repository.stats
      }
    }
  });
});

const generate = asyncHandler(async (req, res) => {
  const repository = await findOwnedRepository(req.user._id, req.params.repositoryId);
  if (repository.status !== 'ready') {
    throw ApiError.badRequest('Index this repository before generating an architecture report');
  }

  const report = await generateArchitectureReport({ repository, user: req.user });
  res.status(201).json({ success: true, data: { report } });
});

module.exports = { get, generate };
