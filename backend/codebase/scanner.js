const fsp = require('fs/promises');
const path = require('path');
const env = require('../config/env');
const { detectLanguage, isBinaryExtension, isSupportedFile, isEntryPoint, detectLayer } = require('./language');
const { isIgnoredDirectory, isIgnoredFile } = require('./ignore');

function looksBinary(buffer) {
  const length = Math.min(buffer.length, 8192);
  for (let index = 0; index < length; index += 1) {
    if (buffer[index] === 0) return true;
  }
  return false;
}

function isMinified(name, content) {
  if (/\.min\.(js|css)$/i.test(name)) return true;
  const lines = content.split('\n');
  if (lines.length <= 3 && content.length > 8000) return true;
  return lines.some((line) => line.length > 12000);
}

/**
 * Recursively scans a project directory, skipping generated/vendor content.
 * Returns text files with metadata and content (bounded by size limits).
 */
async function scanDirectory(rootDir, options = {}) {
  const maxFiles = options.maxFiles || env.maxIndexFiles;
  const maxFileBytes = options.maxFileBytes || env.maxFileBytes;
  const files = [];
  const skipped = [];
  const languageTotals = new Map();
  let totalBytes = 0;
  let visited = 0;

  async function walk(currentDir, relativeDir, depth) {
    if (depth > 30) return;
    let entries;
    try {
      entries = await fsp.readdir(currentDir, { withFileTypes: true });
    } catch (error) {
      skipped.push({ path: relativeDir || '.', reason: `unreadable: ${error.message}` });
      return;
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      if (files.length >= maxFiles) return;
      const relativePath = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;

      if (entry.isSymbolicLink()) {
        skipped.push({ path: relativePath, reason: 'symlink' });
        continue;
      }

      if (entry.isDirectory()) {
        if (isIgnoredDirectory(entry.name)) continue;
        await walk(path.join(currentDir, entry.name), relativePath, depth + 1);
        continue;
      }

      if (!entry.isFile()) continue;
      visited += 1;

      if (isIgnoredFile(entry.name)) {
        skipped.push({ path: relativePath, reason: 'ignored-file' });
        continue;
      }
      if (!isSupportedFile(relativePath)) {
        skipped.push({ path: relativePath, reason: 'unsupported-type' });
        continue;
      }
      if (isBinaryExtension(relativePath)) {
        skipped.push({ path: relativePath, reason: 'binary' });
        continue;
      }

      const absolutePath = path.join(currentDir, entry.name);
      let stat;
      try {
        stat = await fsp.stat(absolutePath);
      } catch (error) {
        skipped.push({ path: relativePath, reason: 'stat-failed' });
        continue;
      }

      if (stat.size === 0) {
        skipped.push({ path: relativePath, reason: 'empty' });
        continue;
      }
      if (stat.size > maxFileBytes) {
        skipped.push({ path: relativePath, reason: 'too-large' });
        continue;
      }

      let buffer;
      try {
        buffer = await fsp.readFile(absolutePath);
      } catch (error) {
        skipped.push({ path: relativePath, reason: 'read-failed' });
        continue;
      }
      if (looksBinary(buffer)) {
        skipped.push({ path: relativePath, reason: 'binary' });
        continue;
      }

      const content = buffer.toString('utf8');
      if (isMinified(entry.name, content)) {
        skipped.push({ path: relativePath, reason: 'minified' });
        continue;
      }

      const language = detectLanguage(relativePath);
      const lineCount = content.split('\n').length;
      const file = {
        path: relativePath.replace(/\\/g, '/'),
        name: entry.name,
        extension: path.extname(entry.name).toLowerCase(),
        language,
        size: stat.size,
        lines: lineCount,
        content,
        isBinary: false,
        isEntryPoint: isEntryPoint(relativePath),
        layer: detectLayer(relativePath)
      };

      files.push(file);
      totalBytes += stat.size;
      const current = languageTotals.get(language) || { files: 0, lines: 0 };
      current.files += 1;
      current.lines += lineCount;
      languageTotals.set(language, current);
    }
  }

  await walk(rootDir, '', 0);

  const languages = [...languageTotals.entries()]
    .map(([name, stats]) => ({ name, files: stats.files, lines: stats.lines }))
    .sort((a, b) => b.files - a.files);

  return {
    files,
    skipped,
    languages,
    totalBytes,
    visited,
    truncated: files.length >= maxFiles
  };
}

module.exports = { scanDirectory, looksBinary, isMinified };
