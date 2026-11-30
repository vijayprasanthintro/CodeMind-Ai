const app = require('./app');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { ensureStorageDirs } = require('./services/storageService');
const { recoverStaleIndexing } = require('./indexing/indexer');
const logger = require('./utils/logger');

let server;

async function start() {
  try {
    ensureStorageDirs();
    await connectDB();
    await recoverStaleIndexing();
    server = app.listen(env.port, () => {
      logger.info(`CodeMind AI API listening on http://localhost:${env.port} (${env.nodeEnv})`);
    });
  } catch (error) {
    logger.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info(`${signal} received, shutting down gracefully`);
  if (server) {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  } else {
    await disconnectDB();
    process.exit(0);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled rejection: ${reason instanceof Error ? reason.stack : reason}`);
});
process.on('uncaughtException', (error) => {
  logger.error(`Uncaught exception: ${error.stack || error.message}`);
});

if (require.main === module) {
  start();
}

module.exports = { start, app };
