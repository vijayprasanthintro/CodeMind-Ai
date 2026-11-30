const RepositoryFile = require('../models/RepositoryFile');

const CODE_EXTENSIONS = /\.(js|jsx|ts|tsx|mjs|cjs|py|java|kt|go|rb|php|cs|cpp|c|rs|swift|vue|svelte)$/i;

function pluralize(word) {
  if (/ies$/i.test(word)) return word;
  if (/(?:ss|sh|ch|x|z)es$/i.test(word)) return word;
  if (/(ss|sh|ch|x|z)$/i.test(word)) return `${word}es`;
  if (/s$/i.test(word)) return word;
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
}

function modelNameFromPath(filePath) {
  const base = filePath.split('/').pop().replace(/\.[^.]+$/, '');
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function inferRoutePrefix(filePath) {
  const base = filePath.split('/').pop().replace(/\.[^.]+$/, '');
  const resource = base
    .replace(/Routes?$/i, '')
    .replace(/\.routes?$/i, '')
    .replace(/[^A-Za-z0-9]/g, '');
  if (!resource) return '/api';
  const normalized = resource.charAt(0).toLowerCase() + resource.slice(1);
  const uncountable = new Set(['auth', 'admin', 'api', 'health', 'search', 'status', 'profile', 'settings']);
  if (uncountable.has(normalized.toLowerCase())) return `/api/${normalized}`;
  return `/api/${pluralize(normalized)}`;
}

function inferType(line) {
  if (/ObjectId|ref\s*:/i.test(line)) return 'objectid';
  if (/\[.*\]/.test(line) || /Array/i.test(line)) return 'array';
  if (/Number|integer/i.test(line)) return 'number';
  if (/Boolean/i.test(line)) return 'boolean';
  if (/Date/i.test(line)) return 'date';
  if (/Map|Object|Mixed/i.test(line)) return 'object';
  return 'string';
}

/**
 * Extracts top-level fields and refs from a Mongoose schema definition.
 */
function parseSchemaFields(content) {
  if (!content) return { fields: [], refs: [] };
  const startMatch = content.search(/new\s+(?:mongoose\.)?Schema\s*\(\s*\{/);
  if (startMatch === -1) return { fields: [], refs: [] };

  const openBrace = content.indexOf('{', startMatch);
  let depth = 0;
  let inString = null;
  let escaped = false;
  let lineStart = openBrace + 1;
  const fields = [];

  const processLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//')) return;
    const keyMatch = trimmed.match(/^['"]?([A-Za-z_$][\w$]*)['"]?\s*:\s*(.+)$/);
    if (!keyMatch) return;
    const name = keyMatch[1];
    if (['type', 'required', 'default', 'ref', 'enum', 'index', 'unique', 'timestamps'].includes(name)) return;
    const raw = keyMatch[2];
    const refMatch = raw.match(/ref\s*:\s*['"]([A-Za-z_]\w*)['"]/);
    fields.push({
      name,
      type: inferType(raw),
      ref: refMatch ? refMatch[1] : null,
      required: /required\s*:\s*true/i.test(raw)
    });
  };

  for (let index = openBrace; index < content.length; index += 1) {
    const char = content[index];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === inString) {
        inString = null;
      }
      continue;
    }

    if (char === '"' || char === "'" || char === '`') {
      inString = char;
      continue;
    }

    if (char === '{') {
      depth += 1;
      if (depth === 1) lineStart = index + 1;
      continue;
    }
    if (char === '}') {
      depth -= 1;
      if (depth === 0) break;
      continue;
    }
    if (char === '\n' && depth === 1) {
      processLine(content.slice(lineStart, index));
      lineStart = index + 1;
    }
  }

  const refs = fields.filter((field) => field.ref).map((field) => ({ field: field.name, target: field.ref }));
  return { fields: fields.slice(0, 40), refs };
}

function detectFrameworks(packages, files) {
  const dependencies = {};
  for (const pkg of packages) {
    for (const [name, version] of Object.entries({
      ...(pkg.parsed?.dependencies || {}),
      ...(pkg.parsed?.devDependencies || {})
    })) {
      dependencies[name] = version;
    }
  }

  const has = (name) => Boolean(dependencies[name]);
  const paths = files.map((file) => file.path.toLowerCase());
  const frameworks = [];

  if (has('react') || paths.some((path) => path.endsWith('.jsx') || path.endsWith('.tsx'))) frameworks.push('React');
  if (has('express')) frameworks.push('Express');
  if (has('mongoose') || has('mongodb')) frameworks.push('MongoDB / Mongoose');
  if (has('jsonwebtoken') || has('passport')) frameworks.push('JWT authentication');
  if (has('bcryptjs') || has('bcrypt')) frameworks.push('bcrypt password hashing');
  if (has('vite')) frameworks.push('Vite');
  if (has('next')) frameworks.push('Next.js');
  if (has('tailwindcss')) frameworks.push('Tailwind CSS');
  if (has('jest') || has('vitest') || has('mocha')) frameworks.push('Automated tests');
  if (has('socket.io')) frameworks.push('Socket.IO');
  if (has('typescript')) frameworks.push('TypeScript');

  return { frameworks, dependencies };
}

function buildRecommendations(structural) {
  const recommendations = [];
  const { overview, backend, database, security, tests } = structural;

  if (!tests.files.length) {
    recommendations.push('No automated test files were detected. Add unit and API integration tests before large refactors.');
  }
  if (!overview.readme) {
    recommendations.push('Add a README that documents setup, environment variables and the main modules.');
  }
  if (!overview.envExample) {
    recommendations.push('Commit a .env.example so required configuration is discoverable without leaking secrets.');
  }
  if (overview.largestFiles.length && overview.largestFiles[0].lines > 800) {
    recommendations.push(
      `Split large files such as ${overview.largestFiles[0].path} (${overview.largestFiles[0].lines} lines) into focused modules.`
    );
  }
  if (backend.detected && !security.helmet) {
    recommendations.push('Add secure HTTP headers (helmet) to the Express app.');
  }
  if (backend.detected && !security.rateLimit) {
    recommendations.push('Add rate limiting to authentication and AI endpoints.');
  }
  if (backend.detected && !security.validation) {
    recommendations.push('Validate request bodies with a schema validator instead of trusting client input.');
  }
  if (database.models.length && !database.relationships.length) {
    recommendations.push('No ObjectId references were detected between models. Document how collections relate if joins are manual.');
  }
  if (overview.frameworks.includes('Next.js')) {
    recommendations.push('This project uses Next.js while CodeMind AI targets separate MERN frontends; some architectural conventions may differ.');
  }
  return recommendations.slice(0, 8);
}

/**
 * Produces a deterministic architecture report from indexed file metadata.
 */
async function analyzeRepository(repository) {
  const files = await RepositoryFile.find({ repository: repository._id })
    .select('path name language layer lines exports symbols imports resolvedImports apiCalls routes isEntryPoint')
    .lean();

  const packageFiles = await RepositoryFile.find({ repository: repository._id, name: 'package.json' })
    .select('+content')
    .limit(8)
    .lean();

  const modelFiles = await RepositoryFile.find({
    repository: repository._id,
    layer: 'database',
    path: /models?\//i
  })
    .select('+content')
    .limit(40)
    .lean();

  const keyFiles = await RepositoryFile.find({
    repository: repository._id,
    $or: [
      { isEntryPoint: true },
      { path: /(^|\/)(app|server|middleware|security|auth)[^/]*\.(js|ts)$/i },
      { path: /(^|\/)middleware\//i }
    ]
  })
    .select('+content')
    .limit(25)
    .lean();

  const packages = packageFiles.map((file) => {
    let parsed = null;
    try {
      parsed = JSON.parse(file.content || '{}');
    } catch (error) {
      parsed = null;
    }
    return { path: file.path, parsed };
  });

  const { frameworks, dependencies } = detectFrameworks(packages, files);

  const layers = files.reduce((acc, file) => {
    acc[file.layer] = (acc[file.layer] || 0) + 1;
    return acc;
  }, {});

  const frontendFiles = files.filter((file) => file.layer === 'frontend');
  const backendFiles = files.filter((file) => file.layer === 'backend');
  const databaseFiles = files.filter((file) => file.layer === 'database');

  const routes = [];
  for (const file of files) {
    for (const route of file.routes || []) {
      if (route.method === 'ROUTE') continue;
      routes.push({
        method: route.method,
        path: route.path,
        file: file.path,
        line: route.line,
        inferredPrefix: inferRoutePrefix(file.path),
        fullPath: `${inferRoutePrefix(file.path)}${route.path === '/' ? '' : route.path}`.replace(/\/+$/, '') || '/'
      });
    }
  }

  const apiCalls = [];
  for (const file of frontendFiles) {
    for (const call of file.apiCalls || []) {
      apiCalls.push({ file: file.path, method: call.method, url: call.url, line: call.line });
    }
  }

  const models = modelFiles.map((file) => {
    const parsed = parseSchemaFields(file.content);
    return {
      name: modelNameFromPath(file.path),
      path: file.path,
      fields: parsed.fields,
      refs: parsed.refs,
      lines: file.lines
    };
  });

  const relationships = [];
  for (const model of models) {
    for (const ref of model.refs) {
      relationships.push({ from: model.name, to: ref.target, field: ref.field });
    }
  }

  const keyContent = keyFiles.map((file) => file.content || '').join('\n');
  const allPaths = files.map((file) => file.path.toLowerCase());

  const security = {
    helmet: /helmet\s*\(/.test(keyContent),
    cors: /\bcors\s*\(/.test(keyContent),
    rateLimit: /rateLimit|rate-limit|express-rate-limit/.test(keyContent),
    validation: /express-validator|joi|zod|celebrate|validationResult/.test(keyContent),
    sanitization: /mongo-sanitize|sanitize|hpp\(/.test(keyContent),
    bcrypt: /bcrypt|argon2/.test(keyContent) || dependencies.bcryptjs || dependencies.bcrypt,
    jwt: /jsonwebtoken|jwt\.sign|jwt\.verify/.test(keyContent) || dependencies.jsonwebtoken
  };

  const authFiles = files
    .filter((file) => /(auth|login|jwt|session|password|security)/i.test(file.path) && CODE_EXTENSIONS.test(file.path))
    .map((file) => file.path)
    .slice(0, 20);

  const testFiles = files.filter((file) => /(__tests__|(^|\/)(test|tests|spec)\/)|\.(test|spec)\.[a-z]+$/i.test(file.path));

  const directories = new Map();
  for (const file of files) {
    const top = file.path.includes('/') ? file.path.split('/')[0] : '(root)';
    directories.set(top, (directories.get(top) || 0) + 1);
  }

  const largestFiles = [...files]
    .sort((a, b) => (b.lines || 0) - (a.lines || 0))
    .slice(0, 5)
    .map((file) => ({ path: file.path, lines: file.lines || 0 }));

  const entryPoints = files.filter((file) => file.isEntryPoint).map((file) => file.path);

  const structural = {
    overview: {
      name: repository.name,
      source: repository.source,
      branch: repository.github?.branch || null,
      files: files.length,
      chunks: repository.stats?.chunkCount || 0,
      lines: files.reduce((sum, file) => sum + (file.lines || 0), 0),
      languages: repository.stats?.languages || [],
      layers,
      frameworks,
      dependencies: Object.keys(dependencies).slice(0, 40),
      entryPoints,
      topDirectories: [...directories.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([name, count]) => ({ name, files: count })),
      largestFiles,
      readme: allPaths.some((path) => path.endsWith('readme.md')),
      envExample: allPaths.some((path) => path.endsWith('.env.example')),
      docker: allPaths.some((path) => path.endsWith('dockerfile') || path.endsWith('docker-compose.yml')),
      ci: allPaths.some((path) => path.includes('.github/workflows'))
    },
    frontend: {
      detected: frontendFiles.length > 0,
      files: frontendFiles.length,
      components: frontendFiles
        .filter((file) => /(^|\/)components\//i.test(file.path))
        .slice(0, 20)
        .map((file) => ({ path: file.path, exports: file.exports || [], lines: file.lines })),
      pages: frontendFiles.filter((file) => /(^|\/)pages\//i.test(file.path)).map((file) => file.path).slice(0, 30),
      contexts: frontendFiles.filter((file) => /(^|\/)context\//i.test(file.path)).map((file) => file.path),
      hooks: frontendFiles.filter((file) => /(^|\/)hooks\//i.test(file.path)).map((file) => file.path),
      services: frontendFiles.filter((file) => /(^|\/)services\//i.test(file.path)).map((file) => file.path),
      routingFiles: frontendFiles
        .filter((file) => /(app|routes?|router)\.(jsx?|tsx?)$/i.test(file.path))
        .map((file) => file.path)
        .slice(0, 10),
      apiCalls: apiCalls.slice(0, 40)
    },
    backend: {
      detected: backendFiles.length > 0,
      files: backendFiles.length,
      controllers: backendFiles.filter((file) => /controller/i.test(file.path)).map((file) => file.path),
      services: backendFiles.filter((file) => /service/i.test(file.path)).map((file) => file.path),
      middleware: backendFiles.filter((file) => /middleware/i.test(file.path)).map((file) => file.path),
      validators: backendFiles.filter((file) => /validat/i.test(file.path)).map((file) => file.path),
      routes: routes.slice(0, 60),
      routeFiles: [...new Set(routes.map((route) => route.file))],
      models: databaseFiles.map((file) => file.path)
    },
    database: {
      detected: models.length > 0,
      models,
      relationships,
      modelFiles: databaseFiles.length
    },
    api: {
      endpoints: routes.slice(0, 60),
      frontendCalls: apiCalls.slice(0, 40)
    },
    auth: {
      detected: authFiles.length > 0 || security.jwt,
      files: authFiles,
      jwt: Boolean(security.jwt),
      passwordHashing: Boolean(security.bcrypt),
      protectedRoutes: routes.length
    },
    security,
    tests: {
      files: testFiles.map((file) => file.path).slice(0, 30),
      count: testFiles.length,
      frameworks: ['jest', 'vitest', 'mocha', 'pytest'].filter((name) => dependencies[name])
    },
    recommendations: []
  };

  structural.recommendations = buildRecommendations(structural);
  return structural;
}

module.exports = { analyzeRepository, parseSchemaFields, inferRoutePrefix, detectFrameworks };
