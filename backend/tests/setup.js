const path = require('path');
const os = require('os');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-that-is-long-enough-for-tests-123456';
process.env.ENCRYPTION_KEY = 'test-encryption-key-that-is-long-enough-for-tests';
process.env.STORAGE_DIR = path.join(os.tmpdir(), `codemind-ai-tests-${process.pid}`);
process.env.BCRYPT_ROUNDS = '4';
process.env.AI_API_KEY = '';
process.env.AI_PROVIDER = 'openai';
process.env.LOG_LEVEL = 'error';
process.env.GITHUB_CLIENT_ID = 'test-github-client-id';
process.env.GITHUB_CLIENT_SECRET = 'test-github-client-secret';
process.env.GITHUB_OAUTH_CALLBACK_URL = 'http://localhost:5000/api/github/oauth/callback';
process.env.GITHUB_CALLBACK_URL = 'http://localhost:5000/api/auth/github/callback';
process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';
process.env.GOOGLE_CALLBACK_URL = 'http://localhost:5000/api/auth/google/callback';
process.env.FRONTEND_URL = 'http://localhost:5173';

const fs = require('fs');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB, disconnectDB } = require('../config/db');
const { ensureStorageDirs } = require('../services/storageService');

jest.setTimeout(180000);

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: '7.0.24' }
  });
  await connectDB(mongoServer.getUri());
  ensureStorageDirs();
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) await mongoServer.stop();
  fs.rmSync(process.env.STORAGE_DIR, { recursive: true, force: true });
});

afterEach(async () => {
  const collections = await mongoose.connection.db.collections();
  for (const collection of collections) {
    await collection.deleteMany({});
  }
});
