const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const unzipper = require('unzipper');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');

const MAX_ENTRIES = 15000;
const MAX_UNCOMPRESSED_BYTES = 300 * 1024 * 1024;
const INVALID_WINDOWS_CHARS = /[<>:"|?*\u0000]/;

function normalizeEntryPath(entryPath) {
  const normalized = String(entryPath).replace(/\\/g, '/');
  const segments = normalized.split('/').filter((segment) => segment && segment !== '.');
  if (!segments.length) return null;
  if (segments.some((segment) => segment === '..')) {
    throw ApiError.badRequest('Archive contains an unsafe path (path traversal detected)');
  }
  if (path.isAbsolute(normalized) || /^[a-zA-Z]:/.test(normalized)) {
    throw ApiError.badRequest('Archive contains an absolute path');
  }
  if (segments.some((segment) => INVALID_WINDOWS_CHARS.test(segment))) {
    throw ApiError.badRequest('Archive contains file names that are not supported on this platform');
  }
  return segments.join('/');
}

function isSymlink(entry) {
  if (!entry || !entry.externalFileAttributes) return false;
  // Unix file mode is stored in the upper 16 bits.
  const mode = (entry.externalFileAttributes >>> 16) & 0o170000;
  return mode === 0o120000;
}

/**
 * Safely extracts a zip archive and returns the extracted project root.
 * Protects against zip-slip, symlinks and zip bombs.
 */
async function extractZip(zipPath, destinationDir) {
  await fsp.mkdir(destinationDir, { recursive: true });

  let directory;
  try {
    directory = await unzipper.Open.file(zipPath);
  } catch (error) {
    throw ApiError.badRequest('The uploaded file is not a valid ZIP archive');
  }

  if (!directory.files || directory.files.length === 0) {
    throw ApiError.badRequest('The ZIP archive is empty');
  }
  if (directory.files.length > MAX_ENTRIES) {
    throw ApiError.badRequest('The ZIP archive contains too many entries');
  }

  const resolvedRoot = path.resolve(destinationDir);
  let totalBytes = 0;
  let extractedFiles = 0;

  for (const entry of directory.files) {
    if (isSymlink(entry)) continue;

    const entryPath = normalizeEntryPath(entry.path);
    if (!entryPath) continue;

    const targetPath = path.resolve(resolvedRoot, entryPath);
    if (targetPath !== resolvedRoot && !targetPath.startsWith(resolvedRoot + path.sep)) {
      throw ApiError.badRequest('Archive contains an unsafe path');
    }

    if (entry.type === 'Directory') {
      await fsp.mkdir(targetPath, { recursive: true });
      continue;
    }

    const uncompressedSize = Number(entry.uncompressedSize) || 0;
    totalBytes += uncompressedSize;
    if (totalBytes > MAX_UNCOMPRESSED_BYTES) {
      throw ApiError.badRequest('Archive expands to an unsafe size');
    }

    await fsp.mkdir(path.dirname(targetPath), { recursive: true });
    await new Promise((resolve, reject) => {
      const readStream = entry.stream();
      const writeStream = fs.createWriteStream(targetPath);
      readStream.on('error', reject);
      writeStream.on('error', reject);
      writeStream.on('finish', resolve);
      readStream.pipe(writeStream);
    });
    extractedFiles += 1;
  }

  if (extractedFiles === 0) {
    throw ApiError.badRequest('The ZIP archive does not contain any files');
  }

  const projectRoot = await findProjectRoot(resolvedRoot);
  logger.info(`Extracted ${extractedFiles} files to ${projectRoot}`);
  return { root: projectRoot, fileCount: extractedFiles, totalBytes };
}

/**
 * GitHub archives wrap everything in a single root folder. Unwrap it when the
 * archive contains exactly one top-level directory and no top-level files.
 */
async function findProjectRoot(rootDir) {
  const entries = await fsp.readdir(rootDir, { withFileTypes: true });
  const visible = entries.filter((entry) => entry.name !== '__MACOSX');
  if (visible.length === 1 && visible[0].isDirectory()) {
    return path.join(rootDir, visible[0].name);
  }
  return rootDir;
}

async function removeDirectory(directory) {
  try {
    await fsp.rm(directory, { recursive: true, force: true });
  } catch (error) {
    logger.warn(`Failed to remove directory ${directory}: ${error.message}`);
  }
}

module.exports = { extractZip, normalizeEntryPath, removeDirectory, findProjectRoot };
