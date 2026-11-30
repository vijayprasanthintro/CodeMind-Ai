const CodeChunk = require('../models/CodeChunk');
const RepositoryFile = require('../models/RepositoryFile');
const { resolveAIConfig } = require('../services/aiSettingsService');
const { embedQuery, LOCAL_MODEL } = require('../ai/embeddingService');
const { rankChunks, expandWithNeighbours } = require('./search');
const logger = require('../utils/logger');

function detectIndexedModel(chunks) {
  const counts = new Map();
  for (const chunk of chunks) {
    if (!chunk.embeddingModel || !Array.isArray(chunk.embedding) || !chunk.embedding.length) continue;
    counts.set(chunk.embeddingModel, (counts.get(chunk.embeddingModel) || 0) + 1);
  }
  let best = '';
  let bestCount = 0;
  for (const [model, count] of counts.entries()) {
    if (count > bestCount) {
      best = model;
      bestCount = count;
    }
  }
  return best;
}

function toSource(item) {
  const chunk = item.chunk;
  return {
    fileId: chunk.file,
    path: chunk.path,
    startLine: chunk.startLine,
    endLine: chunk.endLine,
    score: Number(item.score.toFixed(4)),
    snippet: String(chunk.content || '').slice(0, 260)
  };
}

/**
 * Retrieves the most relevant chunks for a question using the repository's
 * indexed embeddings (or lexical scoring when no compatible vector exists).
 */
async function retrieveContext({ repository, question, topK = 12, maxPerFile = 3 }) {
  const chunks = await CodeChunk.find({ repository: repository._id })
    .select('+embedding')
    .lean();

  if (!chunks.length) {
    return {
      chunks: [],
      sources: [],
      relatedFiles: [],
      embeddingInfo: { model: '', lexicalOnly: true },
      warnings: ['This repository has no indexed code chunks yet.']
    };
  }

  const indexedModel = detectIndexedModel(chunks);
  const config = await resolveAIConfig(repository.owner);
  const warnings = [];

  let queryVector = null;
  if (indexedModel === LOCAL_MODEL) {
    const result = await embedQuery(question, config, LOCAL_MODEL);
    queryVector = result.vector;
  } else if (indexedModel && config.embeddingConfigured) {
    const result = await embedQuery(question, config, indexedModel);
    queryVector = result.vector;
    if (result.warning) warnings.push(result.warning);
  } else if (indexedModel) {
    warnings.push('No compatible embedding provider is configured; using lexical retrieval only.');
  }

  const ranked = rankChunks(chunks, question, queryVector, { topK, maxPerFile });
  const expanded = expandWithNeighbours(ranked, chunks, { maxTotal: Math.max(topK + 4, 14) });

  const paths = [...new Set(expanded.map((item) => item.chunk.path))];
  const files = await RepositoryFile.find({ repository: repository._id, path: { $in: paths } })
    .select('path language layer exports symbols resolvedImports lines')
    .lean();

  const relatedPaths = new Set();
  for (const file of files) {
    for (const imported of file.resolvedImports || []) relatedPaths.add(imported);
  }
  const relatedFiles = await RepositoryFile.find({
    repository: repository._id,
    path: { $in: [...relatedPaths].filter((path) => !paths.includes(path)).slice(0, 12) }
  })
    .select('path language layer exports lines')
    .lean();

  if (!expanded.length) {
    warnings.push('No indexed chunk matched this question closely enough.');
  }

  logger.debug(`Retrieved ${expanded.length} chunks for question in repo ${repository._id}`);

  return {
    chunks: expanded,
    sources: expanded.slice(0, 12).map(toSource),
    relatedFiles,
    fileSummaries: files,
    embeddingInfo: {
      model: indexedModel || (queryVector ? config.embeddingModel : ''),
      lexicalOnly: !queryVector,
      vectorCount: chunks.filter((chunk) => Array.isArray(chunk.embedding) && chunk.embedding.length).length
    },
    warnings
  };
}

module.exports = { retrieveContext, detectIndexedModel };
