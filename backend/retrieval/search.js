const { tokenize, cosineSimilarity } = require('../ai/embeddingService');

function lexicalScore(query, chunk) {
  const tokens = tokenize(query);
  if (!tokens.length) return 0;

  const path = String(chunk.path || '').toLowerCase();
  const content = String(chunk.content || '').toLowerCase();
  const keywords = (chunk.keywords || []).map((keyword) => keyword.toLowerCase());

  let score = 0;
  for (const token of tokens) {
    if (path.includes(token)) score += 4;
    if (keywords.includes(token)) score += 2.5;
    let occurrences = 0;
    let position = content.indexOf(token);
    while (position !== -1 && occurrences < 6) {
      occurrences += 1;
      position = content.indexOf(token, position + token.length);
    }
    score += occurrences;
  }

  const phrase = String(query || '').toLowerCase().trim();
  if (phrase.length > 8 && content.includes(phrase)) score += 5;

  return score / (tokens.length * 5);
}

/**
 * Hybrid semantic + lexical ranking with per-file diversity.
 */
function rankChunks(chunks, query, queryVector, options = {}) {
  const topK = options.topK || 12;
  const maxPerFile = options.maxPerFile || 3;
  if (!chunks.length) return [];

  const lexicalRaw = chunks.map((chunk) => lexicalScore(query, chunk));
  const maxLexical = Math.max(...lexicalRaw, 0.0001);

  const scored = chunks.map((chunk, index) => {
    const lexical = Math.min(lexicalRaw[index] / maxLexical, 1);
    let semantic = 0;
    if (queryVector && Array.isArray(chunk.embedding) && chunk.embedding.length === queryVector.length) {
      semantic = Math.max(0, cosineSimilarity(queryVector, chunk.embedding));
    }
    const score = queryVector ? semantic * 0.68 + lexical * 0.32 : lexical;
    return { chunk, score, lexical, semantic };
  });

  scored.sort((a, b) => b.score - a.score);

  const perFile = new Map();
  const selected = [];
  for (const item of scored) {
    if (item.score <= 0.01) continue;
    const count = perFile.get(item.chunk.path) || 0;
    if (count >= maxPerFile) continue;
    perFile.set(item.chunk.path, count + 1);
    selected.push(item);
    if (selected.length >= topK) break;
  }

  return selected;
}

/**
 * Adds neighbouring chunks from the same file so answers keep surrounding context.
 */
function expandWithNeighbours(selected, allChunks, options = {}) {
  const maxTotal = options.maxTotal || 16;
  const byFile = new Map();
  for (const chunk of allChunks) {
    const list = byFile.get(chunk.path) || [];
    list.push(chunk);
    byFile.set(chunk.path, list);
  }
  for (const list of byFile.values()) list.sort((a, b) => a.chunkIndex - b.chunkIndex);

  const selectedKeys = new Set(selected.map((item) => `${item.chunk.path}:${item.chunk.chunkIndex}`));
  const expanded = [...selected];

  for (const item of selected) {
    if (expanded.length >= maxTotal) break;
    const siblings = byFile.get(item.chunk.path) || [];
    const index = siblings.findIndex((chunk) => chunk.chunkIndex === item.chunk.chunkIndex);
    for (const offset of [-1, 1]) {
      if (expanded.length >= maxTotal) break;
      const neighbour = siblings[index + offset];
      if (!neighbour) continue;
      const key = `${neighbour.path}:${neighbour.chunkIndex}`;
      if (selectedKeys.has(key)) continue;
      selectedKeys.add(key);
      expanded.push({ chunk: neighbour, score: item.score * 0.9, lexical: 0, semantic: 0, isNeighbour: true });
    }
  }

  return expanded.sort((a, b) => b.score - a.score).slice(0, maxTotal);
}

function chunkKey(chunk) {
  return `${chunk.path}:${chunk.startLine}-${chunk.endLine}`;
}

module.exports = { lexicalScore, rankChunks, expandWithNeighbours, chunkKey };
