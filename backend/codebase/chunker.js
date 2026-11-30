const crypto = require('crypto');

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'into', 'const', 'let', 'var',
  'function', 'return', 'import', 'export', 'default', 'class', 'async', 'await',
  'true', 'false', 'null', 'undefined', 'type', 'interface', 'string', 'number',
  'boolean', 'new', 'use', 'using', 'get', 'set', 'value', 'values', 'data', 'file',
  'files', 'code', 'line', 'lines', 'path', 'src', 'index', 'module', 'require'
]);

const BREAK_PATTERN =
  /^[ \t]*(?:export\s+)?(?:async\s+)?(?:function|class|const|let|var|def|public|private|protected|router\.|app\.)/;

function estimateTokens(text) {
  return Math.max(1, Math.ceil((text || '').length / 4));
}

function extractKeywords(text, limit = 12) {
  const identifiers = String(text).match(/[A-Za-z_$][A-Za-z0-9_$]{2,}/g) || [];
  const counts = new Map();

  for (const identifier of identifiers) {
    const parts = identifier
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .split(/[\s_$]+/)
      .map((part) => part.toLowerCase())
      .filter((part) => part.length > 2 && !STOP_WORDS.has(part));

    for (const part of parts) {
      counts.set(part, (counts.get(part) || 0) + 1);
    }
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

function findBreakLine(lines, start, hardEnd) {
  const minimum = Math.min(start + 25, hardEnd - 1);
  for (let index = hardEnd - 1; index > minimum; index -= 1) {
    const line = lines[index];
    if (!line || !line.trim()) return index + 1;
    if (BREAK_PATTERN.test(line) && index > start + 30) return index;
  }
  return hardEnd;
}

function buildChunk(content, startLine, endLine, chunkIndex) {
  const chunkContent = content.length > 12000 ? content.slice(0, 12000) : content;
  return {
    chunkIndex,
    startLine,
    endLine,
    content: chunkContent,
    tokenCount: estimateTokens(chunkContent),
    hash: crypto.createHash('sha256').update(chunkContent).digest('hex'),
    keywords: extractKeywords(chunkContent)
  };
}

function chunkByLines(content, options = {}) {
  const maxLines = options.maxLines || 90;
  const overlap = options.overlap || 12;
  const lines = content.split('\n');
  const chunks = [];

  if (lines.length <= maxLines) {
    return [buildChunk(content, 1, lines.length, 0)];
  }

  let start = 0;
  let index = 0;
  while (start < lines.length) {
    const hardEnd = Math.min(start + maxLines, lines.length);
    const end = hardEnd >= lines.length ? lines.length : findBreakLine(lines, start, hardEnd);
    const slice = lines.slice(start, end).join('\n');
    if (slice.trim()) {
      chunks.push(buildChunk(slice, start + 1, end, index));
      index += 1;
    }
    if (end >= lines.length) break;
    const nextStart = Math.max(start + 1, end - overlap);
    start = nextStart;
  }

  return chunks;
}

function chunkMarkdown(content) {
  const lines = content.split('\n');
  const headingIndexes = [];
  lines.forEach((line, index) => {
    if (/^#{1,3}\s+/.test(line)) headingIndexes.push(index);
  });

  if (headingIndexes.length <= 1 && content.length <= 5000) {
    return [buildChunk(content, 1, lines.length, 0)];
  }

  const sections = [];
  if (!headingIndexes.length || headingIndexes[0] > 0) {
    sections.push({ start: 0, end: headingIndexes[0] ?? lines.length });
  }
  headingIndexes.forEach((headingIndex, position) => {
    const end = headingIndexes[position + 1] ?? lines.length;
    sections.push({ start: headingIndex, end });
  });

  const chunks = [];
  let current = null;
  let chunkIndex = 0;

  for (const section of sections) {
    const text = lines.slice(section.start, section.end).join('\n');
    if (!text.trim()) continue;

    if (!current || current.content.length + text.length > 4500) {
      if (current) {
        chunks.push(
          buildChunk(current.content.trim(), current.start + 1, current.end, chunkIndex)
        );
        chunkIndex += 1;
      }
      current = { content: text, start: section.start, end: section.end };
    } else {
      current.content += `\n${text}`;
      current.end = section.end;
    }
  }

  if (current && current.content.trim()) {
    chunks.push(buildChunk(current.content.trim(), current.start + 1, current.end, chunkIndex));
  }

  return chunks.length ? chunks : [buildChunk(content, 1, lines.length, 0)];
}

/**
 * Splits a source file into semantically meaningful, line-addressable chunks.
 */
function chunkFile(file) {
  const content = file.content || '';
  if (!content.trim()) return [];

  if (file.language === 'markdown') return chunkMarkdown(content);
  if (file.language === 'json') return chunkByLines(content, { maxLines: 120, overlap: 15 });

  return chunkByLines(content, { maxLines: 90, overlap: 12 });
}

function buildEmbeddingText(chunk, file) {
  const header = `File: ${file.path}\nLanguage: ${file.language}\nLines: ${chunk.startLine}-${chunk.endLine}\n\n`;
  const body = chunk.content.length > 6000 ? chunk.content.slice(0, 6000) : chunk.content;
  return `${header}${body}`;
}

module.exports = { chunkFile, chunkByLines, chunkMarkdown, extractKeywords, estimateTokens, buildEmbeddingText };
