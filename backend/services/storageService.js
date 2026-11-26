const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const env = require('../config/env');
const { extractZip, removeDirectory } = require('../codebase/zipExtractor');
const logger = require('../utils/logger');

function repoRoot(repositoryId) {
  return path.join(env.storageDir, 'repos', String(repositoryId));
}

async function prepareRepositoryDir(repositoryId) {
  const root = repoRoot(repositoryId);
  await removeDirectory(root);
  await fsp.mkdir(root, { recursive: true });
  return root;
}

async function extractArchiveForRepository(repositoryId, zipPath) {
  const root = await prepareRepositoryDir(repositoryId);
  const projectDir = path.join(root, 'project');
  const result = await extractZip(zipPath, projectDir);
  logger.info(`Repository ${repositoryId} extracted to ${result.root}`);
  return result;
}

async function removeRepositoryStorage(repositoryId) {
  await removeDirectory(repoRoot(repositoryId));
}

async function removeFileIfExists(filePath) {
  if (!filePath) return;
  try {
    await fsp.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') logger.warn(`Could not delete ${filePath}: ${error.message}`);
  }
}

function ensureStorageDirs() {
  fs.mkdirSync(path.join(env.storageDir, 'repos'), { recursive: true });
  fs.mkdirSync(path.join(env.storageDir, 'tmp'), { recursive: true });
}

module.exports = {
  repoRoot,
  prepareRepositoryDir,
  extractArchiveForRepository,
  removeRepositoryStorage,
  removeFileIfExists,
  ensureStorageDirs
};
