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

  const config = await resolveAIConfig(user._id);
  if (!config.configured) {
    warnings.push('No AI provider is configured. Diagrams and structural analysis were generated deterministically.');
  }

  // Persist the deterministic report first. Diagrams are produced from the
  // indexed source tree and never depend on the AI call, so waiting for a slow
  // provider only risked timing out the request and leaving the UI blank.
  const report = await ArchitectureReport.create({
    repository: repository._id,
    user: user._id,
    status: 'ready',
    summary: buildSummary(repository, structural),
    aiNarrative: '',
    sections: structural,
    diagrams,
    metadata: {
      model: '',
      provider: '',
      generatedBy: 'static-analysis',
      fileCount: structural.overview.files,
      chunkCount: repository.stats?.chunkCount || 0,
      indexVersion: repository.indexVersion || 0
    },
    warnings,
    generatedAt: new Date()
  });

  if (config.configured) {
    const reportId = report._id;
    // Deliberately detached: the request can return the usable diagrams
    // immediately while the optional narrative finishes in the background.
    setImmediate(async () => {
      try {
        const messages = buildArchitectureMessages({ repository, structural });
        const result = await chatCompletion({ config, messages, maxTokens: 2600 });
        if (!result?.content) return;
        await ArchitectureReport.findByIdAndUpdate(reportId, {
          $set: {
            aiNarrative: result.content,
            'metadata.model': result.model || '',
            'metadata.provider': result.provider || '',
            'metadata.generatedBy': 'ai+static-analysis'
          }
        });
      } catch (error) {
        logger.warn(`Architecture AI narrative failed: ${error.message}`);
        try {
          await ArchitectureReport.findByIdAndUpdate(reportId, {
            $push: { warnings: `AI narrative could not be generated: ${error.message}` }
          });
        } catch (updateError) {
          logger.warn(`Could not record architecture AI warning: ${updateError.message}`);
        }
      }
    });
  }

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
