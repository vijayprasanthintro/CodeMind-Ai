const fs = require('fs');
const Repository = require('../models/Repository');
const RepositoryFile = require('../models/RepositoryFile');
const CodeChunk = require('../models/CodeChunk');
const { scanDirectory } = require('../codebase/scanner');
const { analyzeSource } = require('../codebase/parser');
const { chunkFile, buildEmbeddingText } = require('../codebase/chunker');
const { resolveAIConfig } = require('../services/aiSettingsService');
const { embedTexts } = require('../ai/embeddingService');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { trackEvent } = require('../services/activityService');

const activeJobs = new Set();
const lastProgressUpdate = new Map();

function isIndexing(repositoryId) {
  return activeJobs.has(String(repositoryId));
}

async function updateProgress(repositoryId, phase, percent, message, extra = {}) {
  const key = String(repositoryId);
  const now = Date.now();
  const last = lastProgressUpdate.get(key) || 0;
  const force = !lastProgressUpdate.has(key) || percent >= 100 || extra.force;
  if (!force && now - last < 700 && percent % 5 !== 0) return;
  lastProgressUpdate.set(key, now);

  await Repository.updateOne(
    { _id: repositoryId },
    {
      $set: {
        'indexProgress.phase': phase,
        'indexProgress.percent': Math.round(percent),
        'indexProgress.message': message,
        ...extra.fields
      }
    }
  );
}

function chunkArray(items, size) {
  const batches = [];
  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }
  return batches;
}

/**
 * Full indexing pipeline: scan -> parse -> chunk -> embed -> persist.
 * This function is awaited by the background job runner and by tests.
 */
async function runIndexing(repositoryId, options = {}) {
  const key = String(repositoryId);
  if (activeJobs.has(key) && !options.preRegistered) {
    throw ApiError.conflict('Indexing is already running for this repository');
  }
  activeJobs.add(key);
  lastProgressUpdate.delete(key);

  const startedAt = new Date();
  const warnings = [];

  try {
    const repository = await Repository.findById(repositoryId).select('+localPath');
    if (!repository) throw ApiError.notFound('Repository not found');
    if (!repository.localPath || !fs.existsSync(repository.localPath)) {
      throw ApiError.badRequest('Repository source files are missing. Upload the archive again.');
    }

    await Repository.updateOne(
      { _id: repositoryId },
      {
        $set: {
          status: 'indexing',
          errorMessage: '',
          warnings: [],
          'indexProgress.phase': 'scanning',
          'indexProgress.percent': 2,
          'indexProgress.processed': 0,
          'indexProgress.total': 0,
          'indexProgress.message': 'Scanning repository files',
          'indexProgress.startedAt': startedAt,
          'indexProgress.completedAt': null
        }
      }
    );

    const scan = await scanDirectory(repository.localPath);
    if (!scan.files.length) {
      throw ApiError.badRequest(
        'No supported source files were found. The archive may only contain ignored or binary files.'
      );
    }

    if (scan.truncated) {
      warnings.push(
        `Indexing stopped at the ${scan.files.length}-file limit. Increase MAX_INDEX_FILES to index the whole repository.`
      );
    }

    await updateProgress(repositoryId, 'analyzing', 8, `Analyzing ${scan.files.length} files`, {
      fields: { 'indexProgress.total': scan.files.length }
    });

    const pathSet = new Set(scan.files.map((file) => file.path));
    const fileDocs = [];
    let analyzed = 0;

    for (const file of scan.files) {
      const analysis = analyzeSource(file.content, file.path, file.language, pathSet);
      fileDocs.push({
        repository: repositoryId,
        path: file.path,
        name: file.name,
        extension: file.extension,
        language: file.language,
        size: file.size,
        lines: file.lines,
        content: file.content,
        hash: analysis.hash,
        imports: analysis.imports,
        resolvedImports: analysis.resolvedImports,
        exports: analysis.exports,
        symbols: analysis.symbols,
        apiCalls: analysis.apiCalls,
        routes: analysis.routes,
        isBinary: false,
        isEntryPoint: file.isEntryPoint,
        layer: file.layer
      });
      analyzed += 1;
      if (analyzed % 100 === 0) {
        await updateProgress(
          repositoryId,
          'analyzing',
          8 + Math.round((analyzed / scan.files.length) * 12),
          `Analyzing files (${analyzed}/${scan.files.length})`,
          { fields: { 'indexProgress.processed': analyzed } }
        );
      }
    }

    await updateProgress(repositoryId, 'storing', 20, 'Storing file metadata', { force: true });

    await RepositoryFile.deleteMany({ repository: repositoryId });
    await CodeChunk.deleteMany({ repository: repositoryId });

    const insertedFiles = [];
    for (const batch of chunkArray(fileDocs, 100)) {
      const inserted = await RepositoryFile.insertMany(batch, { ordered: true });
      insertedFiles.push(...inserted);
    }

    const fileIdByPath = new Map(insertedFiles.map((doc) => [doc.path, doc._id]));

    await updateProgress(repositoryId, 'chunking', 32, 'Splitting code into chunks', { force: true });

    const chunkDocs = [];
    let chunkedFiles = 0;
    for (const file of scan.files) {
      const chunks = chunkFile(file);
      for (const chunk of chunks) {
        chunkDocs.push({
          repository: repositoryId,
          file: fileIdByPath.get(file.path),
          path: file.path,
          language: file.language,
          chunkIndex: chunk.chunkIndex,
          startLine: chunk.startLine,
          endLine: chunk.endLine,
          content: chunk.content,
          tokenCount: chunk.tokenCount,
          hash: chunk.hash,
          keywords: chunk.keywords,
          embedding: [],
          embeddingModel: '',
          embeddingDim: 0,
          _embeddingText: buildEmbeddingText(chunk, file)
        });
      }
      chunkedFiles += 1;
      if (chunkedFiles % 200 === 0) {
        await updateProgress(
          repositoryId,
          'chunking',
          32 + Math.round((chunkedFiles / scan.files.length) * 8),
          `Chunking files (${chunkedFiles}/${scan.files.length})`
        );
      }
    }

    if (!chunkDocs.length) throw ApiError.badRequest('No indexable code chunks were produced');

    await updateProgress(
      repositoryId,
      'embedding',
      42,
      `Generating embeddings for ${chunkDocs.length} chunks`,
      { fields: { 'indexProgress.total': chunkDocs.length, 'indexProgress.processed': 0 }, force: true }
    );

    const config = await resolveAIConfig(repository.owner);
    const embeddingTexts = chunkDocs.map((chunk) => chunk._embeddingText);
    const embeddingResult = await embedTexts(embeddingTexts, config, {
      batchSize: 32,
      onProgress: async (processed, total) => {
        await updateProgress(
          repositoryId,
          'embedding',
          42 + Math.round((processed / total) * 42),
          `Embedding chunks (${processed}/${total})`,
          { fields: { 'indexProgress.processed': processed } }
        );
      }
    });

    if (embeddingResult.warning) warnings.push(embeddingResult.warning);

    chunkDocs.forEach((chunk, index) => {
      chunk.embedding = embeddingResult.vectors[index] || [];
      chunk.embeddingModel = embeddingResult.model;
      chunk.embeddingDim = embeddingResult.dim;
      delete chunk._embeddingText;
    });

    await updateProgress(repositoryId, 'storing', 88, 'Saving search index', { force: true });

    for (const batch of chunkArray(chunkDocs, 200)) {
      await CodeChunk.insertMany(batch, { ordered: true });
    }

    const totalLines = scan.files.reduce((sum, file) => sum + file.lines, 0);
    const completedAt = new Date();

    const updatedRepository = await Repository.findOneAndUpdate(
      { _id: repositoryId },
      {
        $set: {
          status: 'ready',
          errorMessage: '',
          warnings,
          lastIndexedAt: completedAt,
          'stats.fileCount': scan.files.length,
          'stats.chunkCount': chunkDocs.length,
          'stats.totalLines': totalLines,
          'stats.totalBytes': scan.totalBytes,
          'stats.languages': scan.languages,
          'stats.embeddingModel': embeddingResult.model,
          'stats.embeddingProvider': embeddingResult.provider,
          'indexProgress.phase': 'ready',
          'indexProgress.percent': 100,
          'indexProgress.processed': chunkDocs.length,
          'indexProgress.total': chunkDocs.length,
          'indexProgress.message': `Indexed ${scan.files.length} files into ${chunkDocs.length} chunks`,
          'indexProgress.completedAt': completedAt
        },
        $inc: { indexVersion: 1 }
      },
      { new: true }
    ).select('indexVersion');

    await trackEvent({
      user: repository.owner,
      category: 'indexing',
      type: 'indexing.completed',
      status: 'success',
      repository: repositoryId,
      repositoryName: repository.name,
      message: `Indexed ${scan.files.length} files into ${chunkDocs.length} chunks`,
      metadata: {
        fileCount: scan.files.length,
        chunkCount: chunkDocs.length,
        indexVersion: updatedRepository?.indexVersion ?? repository.indexVersion + 1
      }
    });

    logger.info(
      `Indexed repository ${repositoryId}: ${scan.files.length} files, ${chunkDocs.length} chunks, ${embeddingResult.model}`
    );

    return {
      fileCount: scan.files.length,
      chunkCount: chunkDocs.length,
      totalLines,
      languages: scan.languages,
      skipped: scan.skipped.length,
      embeddingModel: embeddingResult.model,
      embeddingProvider: embeddingResult.provider,
      warnings
    };
  } catch (error) {
    logger.error(`Indexing failed for repository ${repositoryId}: ${error.message}`);
    const failedRepo = await Repository.findById(repositoryId).select('name owner').lean().catch(() => null);
    await trackEvent({
      user: failedRepo?.owner,
      category: 'indexing',
      type: 'indexing.failed',
      status: 'failed',
      repository: repositoryId,
      repositoryName: failedRepo?.name || '',
      message: `Indexing failed: ${error.message}`.slice(0, 300)
    });
    await Repository.updateOne(
      { _id: repositoryId },
      {
        $set: {
          status: 'failed',
          errorMessage: error.message,
          warnings,
          'indexProgress.phase': 'failed',
          'indexProgress.message': error.message,
          'indexProgress.completedAt': new Date()
        }
      }
    ).catch(() => {});
    throw error;
  } finally {
    activeJobs.delete(key);
    lastProgressUpdate.delete(key);
  }
}

/**
 * Starts indexing in the background and returns immediately.
 */
function startIndexing(repositoryId) {
  const key = String(repositoryId);
  if (activeJobs.has(key)) {
    throw ApiError.conflict('Indexing is already running for this repository');
  }
  activeJobs.add(key);

  setImmediate(() => {
    runIndexing(repositoryId, { preRegistered: true }).catch((error) => {
      logger.error(`Background indexing error: ${error.message}`);
    });
  });

  return { started: true, repositoryId: key };
}

/**
 * Converts indexing rows left behind by a crashed/restarted process into a
 * visible failed state instead of showing them as perpetually active.
 */
async function recoverStaleIndexing() {
  const staleBefore = new Date(Date.now() - 2 * 60 * 1000);
  const message = 'Indexing was interrupted by a server restart. Re-import the repository to retry.';
  const result = await Repository.updateMany(
    {
      status: { $in: ['pending', 'queued', 'extracting', 'scanning', 'indexing'] },
      $or: [
        { 'indexProgress.startedAt': { $lt: staleBefore } },
        { 'indexProgress.startedAt': { $exists: false }, updatedAt: { $lt: staleBefore } }
      ]
    },
    {
      $set: {
        status: 'failed',
        errorMessage: message,
        'indexProgress.phase': 'failed',
        'indexProgress.message': message,
        'indexProgress.completedAt': new Date()
      }
    }
  );
  if (result.modifiedCount) {
    logger.warn(`Recovered ${result.modifiedCount} interrupted indexing job(s)`);
  }
  return result.modifiedCount;
}

module.exports = { runIndexing, startIndexing, isIndexing, updateProgress, recoverStaleIndexing };
