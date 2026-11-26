const RepositoryFile = require('../models/RepositoryFile');
const ApiError = require('../utils/ApiError');

const MAX_GRAPH_NODES = 140;

function fileType(file) {
  if (file.layer === 'frontend') {
    if (file.path.includes('/pages/')) return 'page';
    if (file.path.includes('/components/')) return 'component';
    if (file.path.includes('/context/')) return 'context';
    if (file.path.includes('/services/')) return 'service';
    if (file.path.includes('/hooks/')) return 'hook';
    return 'frontend';
  }
  if (file.layer === 'backend') {
    if (file.path.includes('controller')) return 'controller';
    if (file.path.includes('route')) return 'route';
    if (file.path.includes('model') || file.layer === 'database') return 'model';
    if (file.path.includes('middleware')) return 'middleware';
    if (file.path.includes('service')) return 'service';
    return 'backend';
  }
  if (file.layer === 'database') return 'model';
  return file.layer;
}

async function loadFileIndex(repositoryId) {
  const files = await RepositoryFile.find({ repository: repositoryId })
    .select('path name language layer resolvedImports imports exports symbols apiCalls routes lines isEntryPoint')
    .lean();
  const byPath = new Map(files.map((file) => [file.path, file]));
  const dependents = new Map();
  for (const file of files) {
    for (const target of file.resolvedImports || []) {
      if (!byPath.has(target)) continue;
      const list = dependents.get(target) || [];
      list.push(file.path);
      dependents.set(target, list);
    }
  }
  return { files, byPath, dependents };
}

function toNode(file, degree) {
  return {
    id: file.path,
    path: file.path,
    label: file.name,
    language: file.language,
    layer: file.layer,
    type: fileType(file),
    isEntryPoint: Boolean(file.isEntryPoint),
    lines: file.lines,
    degree
  };
}

function buildGraph(fileIndex, options = {}) {
  const { files, byPath, dependents } = fileIndex;
  const focusPath = options.focusPath || null;
  const depth = Math.min(Math.max(options.depth || 2, 1), 4);

  let included = new Set();
  if (focusPath) {
    if (!byPath.has(focusPath)) throw ApiError.notFound(`File "${focusPath}" is not indexed`);
    const queue = [{ path: focusPath, distance: 0 }];
    included.add(focusPath);
    while (queue.length) {
      const current = queue.shift();
      if (current.distance >= depth) continue;
      const file = byPath.get(current.path);
      const neighbours = [
        ...(file?.resolvedImports || []),
        ...(dependents.get(current.path) || [])
      ];
      for (const neighbour of neighbours) {
        if (!byPath.has(neighbour) || included.has(neighbour)) continue;
        included.add(neighbour);
        queue.push({ path: neighbour, distance: current.distance + 1 });
      }
    }
  } else {
    const ranked = files
      .map((file) => ({
        path: file.path,
        score:
          (file.resolvedImports?.length || 0) +
          (dependents.get(file.path)?.length || 0) * 1.5 +
          (file.isEntryPoint ? 8 : 0)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_GRAPH_NODES);
    included = new Set(ranked.map((item) => item.path));
  }

  const degree = new Map();
  const edges = [];
  for (const file of files) {
    if (!included.has(file.path)) continue;
    for (const target of file.resolvedImports || []) {
      if (!included.has(target) || target === file.path) continue;
      edges.push({
        id: `${file.path}->${target}`,
        source: file.path,
        target,
        type: 'import'
      });
      degree.set(file.path, (degree.get(file.path) || 0) + 1);
      degree.set(target, (degree.get(target) || 0) + 1);
    }
  }

  const nodes = files
    .filter((file) => included.has(file.path))
    .map((file) => toNode(file, degree.get(file.path) || 0));

  return {
    nodes,
    edges,
    stats: {
      nodes: nodes.length,
      edges: edges.length,
      layers: nodes.reduce((acc, node) => {
        acc[node.layer] = (acc[node.layer] || 0) + 1;
        return acc;
      }, {})
    }
  };
}

function normalizeRoutePath(routePath) {
  return String(routePath || '')
    .replace(/^\/api/, '')
    .replace(/\$\{[^}]+\}/g, ':param')
    .replace(/:[A-Za-z_]\w*/g, ':param')
    .replace(/\/+$/, '')
    .toLowerCase();
}

function pathsLikelyMatch(callUrl, routePath) {
  const call = normalizeRoutePath(String(callUrl).split('?')[0]);
  const route = normalizeRoutePath(routePath);
  if (!call || !route) return false;
  const callSegments = call.split('/').filter(Boolean);
  const routeSegments = route.split('/').filter(Boolean);
  if (!callSegments.length || !routeSegments.length) return false;
  if (callSegments.length !== routeSegments.length) return false;
  let matches = 0;
  for (let index = 0; index < routeSegments.length; index += 1) {
    const routeSegment = routeSegments[index];
    const callSegment = callSegments[index];
    if (routeSegment === ':param' || callSegment === ':param') {
      matches += 1;
    } else if (routeSegment === callSegment) {
      matches += 1;
    } else if (routeSegment.startsWith(':') || callSegment.startsWith(':')) {
      matches += 1;
    } else {
      return false;
    }
  }
  return matches >= Math.min(2, routeSegments.length);
}

function findApiLinks(fileIndex, file) {
  const links = [];
  const apiCalls = file.apiCalls || [];

  if (apiCalls.length) {
    for (const other of fileIndex.files) {
      if (!other.routes?.length) continue;
      for (const route of other.routes) {
        for (const call of apiCalls) {
          if (pathsLikelyMatch(call.url, route.path)) {
            links.push({
              from: file.path,
              to: other.path,
              type: 'api-call',
              method: route.method === 'ROUTE' ? call.method : route.method,
              route: route.path,
              callUrl: call.url
            });
          }
        }
      }
    }
  }

  if (file.routes?.length) {
    for (const other of fileIndex.files) {
      if (!other.apiCalls?.length) continue;
      for (const route of file.routes) {
        for (const call of other.apiCalls) {
          if (pathsLikelyMatch(call.url, route.path)) {
            links.push({
              from: other.path,
              to: file.path,
              type: 'api-call',
              method: route.method === 'ROUTE' ? call.method : route.method,
              route: route.path,
              callUrl: call.url
            });
          }
        }
      }
    }
  }

  const seen = new Set();
  return links.filter((link) => {
    const key = `${link.from}->${link.to}:${link.method}:${link.route}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 20);
}

function getRelatedFiles(fileIndex, filePath) {
  const file = fileIndex.byPath.get(filePath);
  if (!file) throw ApiError.notFound(`File "${filePath}" is not indexed`);

  const imports = (file.resolvedImports || [])
    .filter((path) => fileIndex.byPath.has(path))
    .map((path) => {
      const target = fileIndex.byPath.get(path);
      return { path, language: target.language, layer: target.layer, relationship: 'imports' };
    });

  const importedBy = (fileIndex.dependents.get(filePath) || []).map((path) => {
    const source = fileIndex.byPath.get(path);
    return { path, language: source.language, layer: source.layer, relationship: 'imported-by' };
  });

  const siblings = fileIndex.files
    .filter((item) => {
      if (item.path === filePath) return false;
      const dir = item.path.split('/').slice(0, -1).join('/');
      const focusDir = filePath.split('/').slice(0, -1).join('/');
      return dir === focusDir;
    })
    .slice(0, 8)
    .map((item) => ({ path: item.path, language: item.language, layer: item.layer, relationship: 'same-folder' }));

  const apiLinks = findApiLinks(fileIndex, file);

  return {
    file: {
      path: file.path,
      name: file.name,
      language: file.language,
      layer: file.layer,
      lines: file.lines,
      exports: file.exports || [],
      symbols: file.symbols || []
    },
    imports,
    importedBy,
    siblings,
    apiLinks,
    total: imports.length + importedBy.length + siblings.length + apiLinks.length
  };
}

function analyzeImpact(fileIndex, filePath) {
  const file = fileIndex.byPath.get(filePath);
  if (!file) throw ApiError.notFound(`File "${filePath}" is not indexed`);

  const direct = fileIndex.dependents.get(filePath) || [];
  const levels = new Map();
  const queue = direct.map((path) => ({ path, distance: 1, via: filePath }));
  const seen = new Set([filePath]);

  while (queue.length) {
    const current = queue.shift();
    if (seen.has(current.path) || current.distance > 3) continue;
    seen.add(current.path);
    levels.set(current.path, current);
    for (const dependent of fileIndex.dependents.get(current.path) || []) {
      if (!seen.has(dependent)) {
        queue.push({ path: dependent, distance: current.distance + 1, via: current.path });
      }
    }
  }

  const affectedFiles = [...levels.values()]
    .map((entry) => {
      const target = fileIndex.byPath.get(entry.path);
      return {
        path: entry.path,
        language: target?.language || 'text',
        layer: target?.layer || 'other',
        distance: entry.distance,
        via: entry.via,
        reason:
          entry.distance === 1
            ? `Directly imports ${filePath}`
            : `Depends on ${entry.via}, which is affected by ${filePath}`
      };
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 60);

  const dependencies = (file.resolvedImports || []).filter((path) => fileIndex.byPath.has(path));
  const apiLinks = findApiLinks(fileIndex, file);

  let riskScore = Math.min(
    100,
    direct.length * 12 +
      Math.max(0, affectedFiles.length - direct.length) * 4 +
      (file.layer === 'database' ? 20 : 0) +
      (file.isEntryPoint ? 15 : 0) +
      (apiLinks.length ? 8 : 0) +
      ((file.exports || []).length > 5 ? 6 : 0)
  );
  if (direct.length === 0) riskScore = Math.max(riskScore, 5);

  const riskLevel = riskScore >= 60 ? 'high' : riskScore >= 30 ? 'medium' : 'low';

  const suggestions = [];
  if (direct.length) {
    suggestions.push(`Run the tests that cover ${direct.slice(0, 3).join(', ')} before merging.`);
  }
  if (affectedFiles.some((item) => item.distance >= 2)) {
    suggestions.push('Transitive dependents exist: verify integration behaviour, not only unit tests.');
  }
  if (file.layer === 'database') {
    suggestions.push('This file defines persisted data. Plan a backward-compatible migration and test existing documents.');
  }
  if (apiLinks.length) {
    suggestions.push('API consumers were detected: keep request/response shapes backward compatible.');
  }
  if (!direct.length) {
    suggestions.push('No indexed files import this file directly, so the blast radius is limited.');
  }
  suggestions.push('Re-index the repository after the change so AI answers reflect the new code.');

  return {
    file: {
      path: file.path,
      name: file.name,
      language: file.language,
      layer: file.layer,
      lines: file.lines,
      isEntryPoint: Boolean(file.isEntryPoint),
      exports: file.exports || []
    },
    directDependents: direct,
    dependencies,
    affectedFiles,
    apiLinks,
    riskScore,
    riskLevel,
    summary: `${filePath} has ${direct.length} direct dependent file(s) and ${Math.max(
      0,
      affectedFiles.length - direct.length
    )} transitive dependent file(s). Risk level: ${riskLevel}.`,
    suggestions
  };
}

module.exports = {
  loadFileIndex,
  buildGraph,
  getRelatedFiles,
  analyzeImpact,
  findApiLinks,
  pathsLikelyMatch,
  fileType,
  normalizeRoutePath
};
