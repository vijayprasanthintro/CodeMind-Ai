const IGNORED_DIRECTORIES = new Set([
  'node_modules',
  '.git',
  '.hg',
  '.svn',
  'dist',
  'build',
  'out',
  'coverage',
  '.next',
  '.nuxt',
  '.output',
  '.cache',
  '.parcel-cache',
  '.turbo',
  '.vercel',
  '.netlify',
  '.idea',
  '.vscode',
  '.venv',
  'venv',
  'env',
  '__pycache__',
  '.pytest_cache',
  '.mypy_cache',
  'vendor',
  'target',
  'bin',
  'obj',
  'tmp',
  'temp',
  'logs',
  '.terraform',
  '.angular',
  '.svelte-kit',
  'storybook-static',
  'cypress/videos',
  'cypress/screenshots'
]);

const IGNORED_FILE_PATTERNS = [
  /^package-lock\.json$/i,
  /^yarn\.lock$/i,
  /^pnpm-lock\.yaml$/i,
  /^bun\.lockb$/i,
  /^composer\.lock$/i,
  /^cargo\.lock$/i,
  /\.min\.(js|css)$/i,
  /\.map$/i,
  /\.snap$/i,
  /\.log$/i,
  /\.tmp$/i,
  /^\.DS_Store$/i,
  /^Thumbs\.db$/i,
  /\.(png|jpe?g|gif|webp|ico|bmp|tiff)$/i,
  /\.(woff2?|ttf|otf|eot)$/i,
  /\.(mp4|mov|avi|webm|mp3|wav)$/i,
  /\.(pdf|zip|gz|tar|rar|7z)$/i,
  /\.(exe|dll|so|dylib|class|jar|pyc|o|a|bin|dat|sqlite|db|node|wasm)$/i
];

const MAX_DEPTH = 30;

function isIgnoredDirectory(name) {
  return IGNORED_DIRECTORIES.has(name.toLowerCase());
}

function isIgnoredFile(name) {
  return IGNORED_FILE_PATTERNS.some((pattern) => pattern.test(name));
}

function shouldIgnorePath(relativePath) {
  const segments = relativePath.replace(/\\/g, '/').split('/');
  if (segments.length > MAX_DEPTH) return true;
  return segments.some((segment) => isIgnoredDirectory(segment));
}

module.exports = {
  IGNORED_DIRECTORIES,
  IGNORED_FILE_PATTERNS,
  MAX_DEPTH,
  isIgnoredDirectory,
  isIgnoredFile,
  shouldIgnorePath
};
