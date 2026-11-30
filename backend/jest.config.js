module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  testTimeout: 120000,
  verbose: true,
  collectCoverageFrom: [
    'controllers/**/*.js',
    'services/**/*.js',
    'ai/**/*.js',
    'codebase/**/*.js',
    'retrieval/**/*.js',
    'architecture/**/*.js',
    'utils/**/*.js'
  ],
  coveragePathIgnorePatterns: ['/node_modules/', '/tests/']
};
