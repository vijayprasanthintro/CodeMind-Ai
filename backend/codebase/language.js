const path = require('path');

const LANGUAGE_BY_EXTENSION = {
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.json': 'json',
  '.md': 'markdown',
  '.mdx': 'markdown',
  '.css': 'css',
  '.scss': 'scss',
  '.sass': 'scss',
  '.less': 'less',
  '.html': 'html',
  '.htm': 'html',
  '.vue': 'vue',
  '.svelte': 'svelte',
  '.py': 'python',
  '.java': 'java',
  '.kt': 'kotlin',
  '.go': 'go',
  '.rb': 'ruby',
  '.php': 'php',
  '.cs': 'csharp',
  '.cpp': 'cpp',
  '.cc': 'cpp',
  '.c': 'c',
  '.h': 'c',
  '.hpp': 'cpp',
  '.rs': 'rust',
  '.swift': 'swift',
  '.sql': 'sql',
  '.graphql': 'graphql',
  '.gql': 'graphql',
  '.yml': 'yaml',
  '.yaml': 'yaml',
  '.toml': 'toml',
  '.xml': 'xml',
  '.sh': 'shell',
  '.bash': 'shell',
  '.ps1': 'powershell',
  '.env': 'dotenv',
  '.dockerfile': 'dockerfile',
  '.gitignore': 'text',
  '.txt': 'text'
};

const SPECIAL_FILENAMES = {
  dockerfile: 'dockerfile',
  makefile: 'makefile',
  'package.json': 'json',
  'package-lock.json': 'json',
  'tsconfig.json': 'json',
  'vite.config.js': 'javascript',
  'jest.config.js': 'javascript'
};

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.tiff', '.svg',
  '.pdf', '.zip', '.gz', '.tar', '.rar', '.7z', '.exe', '.dll', '.so', '.dylib',
  '.woff', '.woff2', '.ttf', '.otf', '.eot', '.mp3', '.mp4', '.mov', '.avi',
  '.wav', '.webm', '.class', '.jar', '.pyc', '.o', '.a', '.bin', '.dat',
  '.sqlite', '.db', '.lockb', '.node', '.wasm'
]);

const SUPPORTED_EXTENSIONS = new Set(Object.keys(LANGUAGE_BY_EXTENSION));

function getExtension(filePath) {
  return path.extname(filePath).toLowerCase();
}

function detectLanguage(filePath) {
  const base = path.basename(filePath).toLowerCase();
  if (SPECIAL_FILENAMES[base]) return SPECIAL_FILENAMES[base];
  if (base.startsWith('.env')) return 'dotenv';
  if (base === 'dockerfile' || base.startsWith('dockerfile.')) return 'dockerfile';
  return LANGUAGE_BY_EXTENSION[getExtension(base)] || 'text';
}

function isBinaryExtension(filePath) {
  return BINARY_EXTENSIONS.has(getExtension(filePath));
}

function isSupportedFile(filePath) {
  const base = path.basename(filePath).toLowerCase();
  if (SPECIAL_FILENAMES[base]) return true;
  if (base === 'dockerfile' || base.startsWith('.env')) return true;
  if (!SUPPORTED_EXTENSIONS.has(getExtension(base))) return false;
  return !BINARY_EXTENSIONS.has(getExtension(base));
}

function isCodeLanguage(language) {
  return [
    'javascript', 'typescript', 'python', 'java', 'kotlin', 'go', 'ruby', 'php',
    'csharp', 'cpp', 'c', 'rust', 'swift', 'vue', 'svelte', 'shell', 'sql'
  ].includes(language);
}

const ENTRY_POINT_NAMES = new Set([
  'server.js', 'app.js', 'index.js', 'main.js', 'main.jsx', 'index.jsx',
  'index.ts', 'main.ts', 'main.tsx', 'server.ts', 'app.ts', 'manage.py', 'main.py'
]);

function isEntryPoint(filePath) {
  const base = path.basename(filePath).toLowerCase();
  if (!ENTRY_POINT_NAMES.has(base)) return false;
  return !filePath.includes('/');
}

function detectLayer(filePath) {
  const normalized = filePath.replace(/\\/g, '/').toLowerCase();
  const segments = normalized.split('/');

  if (segments.some((segment) => ['docs', 'documentation'].includes(segment))) return 'docs';
  if (
    /\.(md|mdx)$/.test(normalized) ||
    ['readme.md', 'license', 'changelog.md', 'contributing.md'].includes(segments[segments.length - 1])
  ) {
    return 'docs';
  }
  if (segments.some((segment) => ['models', 'schemas', 'migrations', 'database', 'db'].includes(segment))) {
    return 'database';
  }
  if (
    segments.some((segment) =>
      ['frontend', 'client', 'web', 'components', 'pages', 'layouts', 'context', 'hooks'].includes(segment)
    ) ||
    /\.(jsx|tsx|vue|svelte|css|scss|sass|less)$/.test(normalized)
  ) {
    return 'frontend';
  }
  if (
    segments.some((segment) =>
      [
        'backend', 'server', 'api', 'controllers', 'routes', 'middleware', 'services',
        'validators', 'ai', 'retrieval', 'indexing', 'architecture', 'github', 'codebase'
      ].includes(segment)
    )
  ) {
    return 'backend';
  }
  if (segments.some((segment) => ['utils', 'shared', 'common', 'lib', 'helpers'].includes(segment))) {
    return 'shared';
  }
  if (
    segments.some((segment) => ['config', 'scripts', '.github'].includes(segment)) ||
    /^(package(-lock)?\.json|tsconfig.*\.json|vite\.config\..*|\.env.*|dockerfile|docker-compose.*|\.eslintrc.*|\.prettierrc.*|babel\.config\..*|jest\.config\..*)$/.test(
      segments[segments.length - 1]
    )
  ) {
    return 'config';
  }
  return 'other';
}

module.exports = {
  LANGUAGE_BY_EXTENSION,
  BINARY_EXTENSIONS,
  detectLanguage,
  isBinaryExtension,
  isSupportedFile,
  isCodeLanguage,
  isEntryPoint,
  detectLayer,
  getExtension
};
