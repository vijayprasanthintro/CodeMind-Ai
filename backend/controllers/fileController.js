const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const RepositoryFile = require('../models/RepositoryFile');
const { findOwnedRepository } = require('../services/repositoryService');
const { loadFileIndex, buildGraph, getRelatedFiles, analyzeImpact } = require('../codebase/relationships');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildTree(files) {
  const root = { name: '', path: '', type: 'folder', children: [] };
  const folders = new Map([['', root]]);

  const ensureFolder = (folderPath) => {
    if (folders.has(folderPath)) return folders.get(folderPath);
    const segments = folderPath.split('/');
    const name = segments[segments.length - 1];
    const parentPath = segments.slice(0, -1).join('/');
    const parent = ensureFolder(parentPath);
    const node = { name, path: folderPath, type: 'folder', children: [] };
    parent.children.push(node);
    folders.set(folderPath, node);
    return node;
  };

  for (const file of files) {
    const segments = file.path.split('/');
    const parentPath = segments.slice(0, -1).join('/');
    const parent = ensureFolder(parentPath);
    parent.children.push({
      name: segments[segments.length - 1],
      path: file.path,
      type: 'file',
      language: file.language,
      layer: file.layer,
      lines: file.lines,
      size: file.size
    });
  }

  const sortNode = (node) => {
    node.children.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    node.children.forEach((child) => {
      if (child.type === 'folder') sortNode(child);
    });
  };
  sortNode(root);
  return root;
}

function toFileMetadata(file) {
  return {
    id: file._id,
    path: file.path,
    name: file.name,
    extension: file.extension,
    language: file.language,
    size: file.size,
    lines: file.lines,
    layer: file.layer,
    isEntryPoint: file.isEntryPoint,
    exports: file.exports || [],
    symbolCount: (file.symbols || []).length,
    routeCount: (file.routes || []).length,
    apiCallCount: (file.apiCalls || []).length
  };
}

const list = asyncHandler(async (req, res) => {
  const repository = await findOwnedRepository(req.user._id, req.params.id);
  const query = { repository: repository._id };

  if (req.query.search) {
    query.path = new RegExp(escapeRegex(req.query.search), 'i');
  }
  if (req.query.language) query.language = req.query.language;
  if (req.query.layer) query.layer = req.query.layer;

  const limit = Math.min(Number(req.query.limit) || 5000, 5000);
  const [files, total] = await Promise.all([
    RepositoryFile.find(query)
      .select('path name extension language size lines layer isEntryPoint exports symbols routes apiCalls')
      .sort({ path: 1 })
      .limit(limit)
      .lean(),
    RepositoryFile.countDocuments(query)
  ]);

  const metadata = files.map(toFileMetadata);

  res.json({
    success: true,
    data: {
      repositoryId: repository._id,
      total,
      returned: metadata.length,
      truncated: total > metadata.length,
      files: metadata,
      tree: req.query.search ? null : buildTree(metadata),
      languages: [...new Set(metadata.map((file) => file.language))].sort()
    }
  });
});

const content = asyncHandler(async (req, res) => {
  const repository = await findOwnedRepository(req.user._id, req.params.id);
  const filePath = req.query.path;

  const file = await RepositoryFile.findOne({ repository: repository._id, path: filePath })
    .select('+content')
    .lean();
  if (!file) throw ApiError.notFound(`File "${filePath}" was not found in this repository`);

  const fileIndex = await loadFileIndex(repository._id);
  let related = { imports: [], importedBy: [], siblings: [], apiLinks: [] };
  try {
    related = getRelatedFiles(fileIndex, file.path);
  } catch (error) {
    related = { imports: [], importedBy: [], siblings: [], apiLinks: [] };
  }

  res.json({
    success: true,
    data: {
      file: {
        ...toFileMetadata(file),
        content: file.content || '',
        hash: file.hash,
        imports: file.imports || [],
        resolvedImports: file.resolvedImports || [],
        exports: file.exports || [],
        symbols: file.symbols || [],
        apiCalls: file.apiCalls || [],
        routes: file.routes || []
      },
      related: {
        imports: related.imports,
        importedBy: related.importedBy,
        siblings: related.siblings,
        apiLinks: related.apiLinks
      }
    }
  });
});

const search = asyncHandler(async (req, res) => {
  const repository = await findOwnedRepository(req.user._id, req.params.id);
  const query = req.query.q;
  const regex = new RegExp(escapeRegex(query), 'i');

  const files = await RepositoryFile.find({
    repository: repository._id,
    $or: [{ path: regex }, { content: regex }]
  })
    .select('+content')
    .limit(30)
    .lean();

  const results = files.map((file) => {
    const contentText = file.content || '';
    const contentIndex = contentText.search(regex);
    let snippet = '';
    let line = null;
    if (contentIndex !== -1) {
      line = contentText.slice(0, contentIndex).split('\n').length;
      const start = Math.max(0, contentIndex - 90);
      const end = Math.min(contentText.length, contentIndex + query.length + 140);
      snippet = contentText.slice(start, end).replace(/\s+/g, ' ').trim();
    }
    return {
      id: file._id,
      path: file.path,
      name: file.name,
      language: file.language,
      layer: file.layer,
      lines: file.lines,
      line,
      snippet,
      matchType: contentIndex !== -1 ? 'content' : 'path'
    };
  });

  res.json({ success: true, data: { query, count: results.length, results } });
});

const relationships = asyncHandler(async (req, res) => {
  const repository = await findOwnedRepository(req.user._id, req.params.id);
  const focusPath = req.query.path || null;
  const depth = Number(req.query.depth) || 2;

  const fileIndex = await loadFileIndex(repository._id);
  const graph = buildGraph(fileIndex, { focusPath, depth });

  const payload = { repositoryId: repository._id, graph };
  if (focusPath) {
    payload.related = getRelatedFiles(fileIndex, focusPath);
    payload.impact = analyzeImpact(fileIndex, focusPath);
  }

  res.json({ success: true, data: payload });
});

module.exports = { list, content, search, relationships, buildTree };
