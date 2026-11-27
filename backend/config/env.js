const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const trimTrailingSlash = (value) => String(value || '').trim().replace(/\/+$/, '');

const splitOrigins = (value) =>
  String(value || '')
    .split(',')
    .map((origin) => trimTrailingSlash(origin))
    .filter(Boolean);

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

const productionBackendUrl = 'https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run';
const developmentBackendUrl = 'http://localhost:5000';
const productionFrontendUrl = 'https://ai-code-mind.vercel.app';
const developmentFrontendUrl = 'http://localhost:5173';

const backendBaseUrl =
  trimTrailingSlash(process.env.BACKEND_URL) ||
  (isProduction ? productionBackendUrl : developmentBackendUrl);

const configuredFrontendOrigins = splitOrigins(
  process.env.FRONTEND_URL || (isProduction ? productionFrontendUrl : developmentFrontendUrl)
);
const primaryFrontendUrl =
  configuredFrontendOrigins[0] || (isProduction ? productionFrontendUrl : developmentFrontendUrl);

const jwtSecret =
  process.env.JWT_SECRET ||
  (isProduction ? '' : 'codemind-local-development-secret-change-me-please-32chars');

const encryptionKey =
  process.env.ENCRYPTION_KEY ||
  (isProduction ? '' : 'codemind-local-encryption-key-change-me-please-32chars');

if (isProduction && (!jwtSecret || jwtSecret.length < 32)) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
}
if (isProduction && !process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI is required in production.');
}

const env = {
  nodeEnv,
  isProduction,
  isTest,
  isDevelopment: nodeEnv === 'development',
  port: toInt(process.env.PORT, 5000),
  mongoUri:
    process.env.MONGODB_URI ||
    (isTest ? 'mongodb://127.0.0.1:27017/codemind_test' : 'mongodb://127.0.0.1:27017/codemind'),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  frontendUrl: primaryFrontendUrl,
  corsOrigins: [
    ...new Set([
      ...configuredFrontendOrigins,
      ...splitOrigins(process.env.CORS_ORIGIN)
    ])
  ],
  backendUrl: backendBaseUrl,
  // Only set a cookie Domain when explicitly configured; never infer one.
  cookieDomain: String(process.env.COOKIE_DOMAIN || '').trim(),
  ai: {
    provider: process.env.AI_PROVIDER || 'openai',
    apiKey: process.env.AI_API_KEY || '',
    baseUrl: process.env.AI_BASE_URL || 'https://api.openai.com/v1',
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    embeddingModel: process.env.AI_EMBEDDING_MODEL || 'text-embedding-3-small'
  },
  // Repository integration OAuth. Keep this flow independent from login OAuth.
  github: {
    clientId: process.env.GITHUB_CLIENT_ID || '',
    clientSecret: process.env.GITHUB_CLIENT_SECRET || '',
    callbackUrl:
      trimTrailingSlash(process.env.GITHUB_OAUTH_CALLBACK_URL) ||
      `${backendBaseUrl}/api/github/oauth/callback`,
    scopes: process.env.GITHUB_OAUTH_SCOPES || 'read:user repo'
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    callbackUrl:
      trimTrailingSlash(process.env.GOOGLE_CALLBACK_URL) ||
      `${backendBaseUrl}/api/auth/google/callback`,
    scopes: process.env.GOOGLE_OAUTH_SCOPES || 'openid email profile'
  },
  // GitHub login OAuth reuses the GitHub app credentials but has its own
  // callback URL and read-only scopes so it cannot be confused with repo access.
  githubLogin: {
    clientId: process.env.GITHUB_CLIENT_ID || '',
    clientSecret: process.env.GITHUB_CLIENT_SECRET || '',
    callbackUrl:
      trimTrailingSlash(process.env.GITHUB_CALLBACK_URL) ||
      `${backendBaseUrl}/api/auth/github/callback`,
    scopes: process.env.GITHUB_LOGIN_SCOPES || 'read:user user:email'
  },
  encryptionKey,
  storageDir: process.env.STORAGE_DIR
    ? path.resolve(process.env.STORAGE_DIR)
    : path.resolve(__dirname, '..', 'storage'),
  maxUploadMb: toInt(process.env.MAX_UPLOAD_MB, 50),
  maxIndexFiles: toInt(process.env.MAX_INDEX_FILES, 4000),
  maxFileBytes: toInt(process.env.MAX_FILE_BYTES, 400000),
  bcryptRounds: toInt(process.env.BCRYPT_ROUNDS, isTest ? 4 : 10),
  logLevel: process.env.LOG_LEVEL || (isTest ? 'error' : 'info')
};

if (!isProduction && !isTest) {
  if (!process.env.JWT_SECRET) {
    // eslint-disable-next-line no-console
    console.warn('[config] JWT_SECRET is not set - using an insecure development fallback.');
  }
  if (!process.env.MONGODB_URI) {
    // eslint-disable-next-line no-console
    console.warn('[config] MONGODB_URI is not set - defaulting to local MongoDB.');
  }
}

module.exports = env;
