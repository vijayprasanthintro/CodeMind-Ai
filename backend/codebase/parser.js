const path = require('path');
const crypto = require('crypto');

const MAX_IMPORTS = 80;
const MAX_EXPORTS = 60;
const MAX_SYMBOLS = 80;
const MAX_API_CALLS = 40;
const MAX_ROUTES = 60;

function unique(values, limit) {
  const seen = new Set();
  const output = [];
  for (const value of values) {
    if (!value || typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    output.push(trimmed);
    if (output.length >= limit) break;
  }
  return output;
}

function collectMatches(content, regex, limit, mapper) {
  const results = [];
  let lastIndex = 0;
  let line = 1;
  regex.lastIndex = 0;
  let match = regex.exec(content);
  while (match && results.length < limit) {
    line += (content.slice(lastIndex, match.index).match(/\n/g) || []).length;
    lastIndex = match.index;
    const mapped = mapper(match, line);
    if (mapped) results.push(mapped);
    match = regex.exec(content);
  }
  return results;
}

function extractImports(content, language) {
  const specifiers = [];
  const isWeb = ['javascript', 'typescript', 'vue', 'svelte'].includes(language);

  if (isWeb) {
    const staticImport = /import\s+(?:[^'";]{0,300}?\sfrom\s+)?['"]([^'"]+)['"]/g;
    const exportFrom = /export\s+(?:\*|\{[^}]*\})\s+from\s+['"]([^'"]+)['"]/g;
    const requireCall = /require\(\s*['"]([^'"]+)['"]\s*\)/g;
    const dynamicImport = /import\(\s*['"]([^'"]+)['"]\s*\)/g;
    for (const regex of [staticImport, exportFrom, requireCall, dynamicImport]) {
      let match = regex.exec(content);
      while (match) {
        specifiers.push(match[1]);
        match = regex.exec(content);
      }
    }
  }

  if (language === 'python') {
    const pythonImport = /^\s*(?:from\s+([.\w]+)\s+import|import\s+([.\w]+))/gm;
    let match = pythonImport.exec(content);
    while (match) {
      specifiers.push(match[1] || match[2]);
      match = pythonImport.exec(content);
    }
  }

  if (['css', 'scss', 'less'].includes(language)) {
    const cssImport = /@import\s+(?:url\()?\s*['"]([^'"]+)['"]/g;
    let match = cssImport.exec(content);
    while (match) {
      specifiers.push(match[1]);
      match = cssImport.exec(content);
    }
  }

  if (language === 'html') {
    const scriptSrc = /<(?:script|link)[^>]+(?:src|href)=['"]([^'"]+)['"]/gi;
    let match = scriptSrc.exec(content);
    while (match) {
      if (!/^(https?:)?\/\//.test(match[1])) specifiers.push(match[1]);
      match = scriptSrc.exec(content);
    }
  }

  return unique(
    specifiers.filter((specifier) => specifier.length < 200),
    MAX_IMPORTS
  );
}

function extractExports(content, language) {
  const exportsList = [];

  if (['javascript', 'typescript', 'vue', 'svelte'].includes(language)) {
    const defaultExport = /export\s+default\s+(?:async\s+)?(?:function|class)?\s*([A-Za-z_$][\w$]*)?/g;
    let match = defaultExport.exec(content);
    while (match) {
      exportsList.push(match[1] || 'default');
      match = defaultExport.exec(content);
    }

    const namedExport = /export\s+(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/g;
    match = namedExport.exec(content);
    while (match) {
      exportsList.push(match[1]);
      match = namedExport.exec(content);
    }

    const exportBlock = /export\s*\{([^}]*)\}/g;
    match = exportBlock.exec(content);
    while (match) {
      for (const part of match[1].split(',')) {
        const alias = part.trim().split(/\s+as\s+/).pop();
        if (alias) exportsList.push(alias.trim());
      }
      match = exportBlock.exec(content);
    }

    const moduleExportsObject = /module\.exports\s*=\s*\{([^}]*)\}/g;
    match = moduleExportsObject.exec(content);
    while (match) {
      for (const part of match[1].split(',')) {
        const name = part.split(':')[0].trim();
        if (name) exportsList.push(name);
      }
      match = moduleExportsObject.exec(content);
    }

    const moduleExportsSingle = /module\.exports\s*=\s*([A-Za-z_$][\w$]*)/g;
    match = moduleExportsSingle.exec(content);
    while (match) {
      exportsList.push(match[1]);
      match = moduleExportsSingle.exec(content);
    }

    const namedExportsAssignment = /exports\.([A-Za-z_$][\w$]*)\s*=/g;
    match = namedExportsAssignment.exec(content);
    while (match) {
      exportsList.push(match[1]);
      match = namedExportsAssignment.exec(content);
    }
  }

  if (language === 'python') {
    const pythonTopLevel = /^(?:async\s+)?(?:def|class)\s+([A-Za-z_]\w*)/gm;
    let match = pythonTopLevel.exec(content);
    while (match) {
      exportsList.push(match[1]);
      match = pythonTopLevel.exec(content);
    }
  }

  return unique(exportsList, MAX_EXPORTS);
}

function extractSymbols(content, language) {
  const symbols = [];

  const addMatches = (regex, kind) => {
    const found = collectMatches(content, regex, MAX_SYMBOLS, (match, line) => ({
      name: match[1],
      kind,
      line
    }));
    symbols.push(...found);
  };

  if (['javascript', 'typescript', 'vue', 'svelte'].includes(language)) {
    addMatches(
      /^[ \t]*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/gm,
      'function'
    );
    addMatches(/^[ \t]*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/gm, 'class');
    addMatches(
      /^[ \t]*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/gm,
      'function'
    );
    addMatches(
      /^[ \t]*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?function\b/gm,
      'function'
    );
  } else if (language === 'python') {
    addMatches(/^[ \t]*(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/gm, 'function');
    addMatches(/^[ \t]*class\s+([A-Za-z_]\w*)/gm, 'class');
  } else if (language === 'go') {
    addMatches(/^func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/gm, 'function');
  } else if (['java', 'csharp', 'kotlin', 'cpp', 'c', 'rust', 'swift'].includes(language)) {
    addMatches(
      /^[ \t]*(?:public|private|protected|static|async|final|\s)*[\w<>[\],\s]+\s+([A-Za-z_]\w*)\s*\([^;]*\)\s*\{/gm,
      'function'
    );
    addMatches(/^[ \t]*(?:public|private|protected|abstract|\s)*class\s+([A-Za-z_]\w*)/gm, 'class');
  }

  const seen = new Set();
  return symbols
    .filter((symbol) => {
      if (!symbol.name || seen.has(symbol.name)) return false;
      seen.add(symbol.name);
      return true;
    })
    .slice(0, MAX_SYMBOLS);
}

function extractApiCalls(content, language) {
  if (!['javascript', 'typescript', 'vue', 'svelte'].includes(language)) return [];
  const calls = [];

  const genericCall =
    /(fetch|axios(?:\.(?:get|post|put|patch|delete))?|api(?:Client)?\.(?:get|post|put|patch|delete)|http(?:Client)?\.(?:get|post|put|patch|delete)|request)\s*\(\s*[`'"]([^`'"]+)[`'"]/g;
  const matches = collectMatches(content, genericCall, MAX_API_CALLS, (match, line) => {
    const fn = match[1];
    const url = match[2];
    if (!/^(\/|https?:\/\/|\$\{)/.test(url)) return null;
    const methodMatch = fn.match(/\.(get|post|put|patch|delete)$/i);
    const method = methodMatch ? methodMatch[1].toUpperCase() : 'GET';
    return { method, url, line };
  });
  calls.push(...matches);

  const methodCall = /\.(get|post|put|patch|delete)\s*\(\s*[`'"]([^`'"]+)[`'"]/g;
  const methodMatches = collectMatches(content, methodCall, MAX_API_CALLS, (match, line) => {
    const url = match[2];
    if (!/^(\/|https?:\/\/|\$\{)/.test(url)) return null;
    return { method: match[1].toUpperCase(), url, line };
  });
  calls.push(...methodMatches);

  const seen = new Set();
  return calls
    .filter((call) => {
      const key = `${call.method}:${call.url}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_API_CALLS);
}

function extractRoutes(content, language) {
  if (!['javascript', 'typescript'].includes(language)) return [];
  const routes = [];

  // `api.get(...)` is almost always an HTTP client call in application code,
  // not a server route definition, so it is intentionally excluded here.
  const directRoute = /(?:app|router|server)\s*\.\s*(get|post|put|patch|delete|all)\s*\(\s*[`'"]([^`'"]+)[`'"]/g;
  const matches = collectMatches(content, directRoute, MAX_ROUTES, (match, line) => ({
    method: match[1].toUpperCase(),
    path: match[2],
    line
  }));
  routes.push(...matches);

  const routeChain = /(?:app|router)\s*\.\s*route\s*\(\s*[`'"]([^`'"]+)[`'"]\s*\)/g;
  const chainMatches = collectMatches(content, routeChain, MAX_ROUTES, (match, line) => ({
    method: 'ROUTE',
    path: match[1],
    line
  }));
  routes.push(...chainMatches);

  const seen = new Set();
  return routes
    .filter((route) => {
      const key = `${route.method}:${route.path}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_ROUTES);
}

function normalizeCandidate(candidate) {
  const normalized = path.posix.normalize(candidate.replace(/\\/g, '/')).replace(/^\.\//, '');
  if (normalized.startsWith('../') || normalized === '..') return null;
  return normalized;
}

const RESOLVE_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.json', '.css', '.scss', '.less', '.vue', '.svelte'];

/**
 * Resolves an import specifier to a repository-relative file path when it is
 * a local module. Returns null for third-party packages.
 */
function resolveImportPath(specifier, fromPath, filePathSet) {
  if (!specifier || typeof specifier !== 'string') return null;
  let spec = specifier.split('?')[0].split('#')[0].trim();
  if (!spec || spec.startsWith('node:')) return null;

  const candidates = [];
  if (spec.startsWith('.')) {
    candidates.push(path.posix.join(path.posix.dirname(fromPath), spec));
  } else if (spec.startsWith('@/')) {
    candidates.push(spec.slice(2));
    candidates.push(`src/${spec.slice(2)}`);
  } else if (spec.startsWith('~/')) {
    candidates.push(spec.slice(2));
  } else if (/^(src|app|lib|components|pages|server|backend|frontend)\//.test(spec)) {
    candidates.push(spec);
  } else {
    return null;
  }

  for (const rawCandidate of candidates) {
    const base = normalizeCandidate(rawCandidate);
    if (!base) continue;
    const attempts = [base];
    if (!path.posix.extname(base)) {
      for (const extension of RESOLVE_EXTENSIONS) attempts.push(`${base}${extension}`);
      for (const extension of RESOLVE_EXTENSIONS) attempts.push(`${base}/index${extension}`);
    }
    for (const attempt of attempts) {
      if (filePathSet.has(attempt)) return attempt;
    }
  }
  return null;
}

function analyzeSource(content, filePath, language, filePathSet) {
  const imports = extractImports(content, language);
  const resolvedImports = [];
  for (const specifier of imports) {
    const resolved = resolveImportPath(specifier, filePath, filePathSet);
    if (resolved && resolved !== filePath) resolvedImports.push(resolved);
  }

  return {
    imports,
    resolvedImports: [...new Set(resolvedImports)],
    exports: extractExports(content, language),
    symbols: extractSymbols(content, language),
    apiCalls: extractApiCalls(content, language),
    routes: extractRoutes(content, language),
    hash: crypto.createHash('sha256').update(content).digest('hex')
  };
}

module.exports = {
  analyzeSource,
  extractImports,
  extractExports,
  extractSymbols,
  extractApiCalls,
  extractRoutes,
  resolveImportPath
};
