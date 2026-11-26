const levels = { error: 0, warn: 1, info: 2, debug: 3 };
const env = require('../config/env');

const configured = levels[env.logLevel] ?? 2;

function log(level, message, meta) {
  if (levels[level] > configured) return;
  const line = `[${new Date().toISOString()}] [${level.toUpperCase()}] ${message}`;
  const method = level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log';
  if (meta !== undefined) {
    // eslint-disable-next-line no-console
    console[method](line, meta);
  } else {
    // eslint-disable-next-line no-console
    console[method](line);
  }
}

module.exports = {
  error: (message, meta) => log('error', message, meta),
  warn: (message, meta) => log('warn', message, meta),
  info: (message, meta) => log('info', message, meta),
  debug: (message, meta) => log('debug', message, meta)
};
