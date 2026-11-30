const RepositoryFile = require('../models/RepositoryFile');
const ArchitectureReport = require('../models/ArchitectureReport');
const { analyzeRepository } = require('./analyzer');
const { buildDiagrams } = require('./diagrams');
const { resolveAIConfig } = require('../services/aiSettingsService');
const { chatCompletion } = require('../ai/aiClient');
const { buildArchitectureMessages } = require('../ai/promptBuilder');
const logger = require('../utils/logger');

function buildSummary(repository, structural) {
  const frameworks = structural.overview.frameworks.length
    ? structural.overview.frameworks.join(' / ')
    : 'unclassified';
  return `${repository.name} is a ${frameworks} repository with ${structural.overview.files} indexed source files (${structural.overview.lines.toLocaleString()} lines) across ${structural.overview.languages.length} language(s). Static analysis found ${structural.backend.routes.length} backend route(s), ${structural.database.models.length} data model(s), ${structural.frontend.files} frontend file(s) and ${structural.tests.count} test file(s).`;
}

async function generateArchitectureReport({ repository, user }) {
  const structural = await analyzeRepository(repository);
  const files = await RepositoryFile.find({ repository: repository._id })
    .select('path name language layer lines resolvedImports routes apiCalls')
    .lean();

  const diagrams = buildDiagrams(structural, files);
  const warnings = [];

  let aiNarrative = '';
  let model = '';
  let provider = '';
  let generatedBy = 'static-analysis';

  const config = await resolveAIConfig(user._id);
  if (config.configured) {
    try {
      const messages = buildArchitectureMessages({ repository, structural });
      const result = await chatCompletion({ config, messages, maxTokens: 2600 });
      aiNarrative = result.content;
      model = result.model;
      provider = result.provider;
      generatedBy = 'ai+static-analysis';
    } catch (error) {
      logger.warn(`Architecture AI narrative failed: ${error.message}`);
      warnings.push(`AI narrative could not be generated: ${error.message}`);
    }
  } else {
    warnings.push('No AI provider is configured. Diagrams and structural analysis were generated deterministically.');
  }

  const report = await ArchitectureReport.create({
    repository: repository._id,
    user: user._id,
    status: 'ready',
    summary: buildSummary(repository, structural),
    aiNarrative,
    sections: structural,
    diagrams,
    metadata: {
      model,
      provider,
      generatedBy,
      fileCount: structural.overview.files,
      chunkCount: repository.stats?.chunkCount || 0,
      indexVersion: repository.indexVersion || 0
    },
    warnings,
    generatedAt: new Date()
  });

  // Keep only the five most recent reports per repository.
  const oldReports = await ArchitectureReport.find({ repository: repository._id })
    .sort({ createdAt: -1 })
    .skip(5)
    .select('_id')
    .lean();
  if (oldReports.length) {
    await ArchitectureReport.deleteMany({ _id: { $in: oldReports.map((item) => item._id) } });
  }

  return report;
}

async function getLatestReport(repositoryId) {
  return ArchitectureReport.findOne({ repository: repositoryId }).sort({ createdAt: -1 });
}

module.exports = { generateArchitectureReport, getLatestReport, buildSummary };
