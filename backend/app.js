const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const hpp = require('hpp');
const morgan = require('morgan');
const mongoose = require('mongoose');
const env = require('./config/env');
const { sanitizeRequest } = require('./utils/sanitize');
const ApiError = require('./utils/ApiError');
const { apiLimiter } = require('./middleware/rateLimiters');
const errorHandler = require('./middleware/errorHandler');
const notFound = require('./middleware/notFound');

const authRoutes = require('./routes/authRoutes');
const repositoryRoutes = require('./routes/repositoryRoutes');
const aiRoutes = require('./routes/aiRoutes');
const architectureRoutes = require('./routes/architectureRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const githubRoutes = require('./routes/githubRoutes');
const designRoutes = require('./routes/designRoutes');
const activityRoutes = require('./routes/activityRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

app.disable('x-powered-by');
if (env.isProduction) app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

const allowedOrigins = new Set(env.corsOrigins);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin)) return callback(null, true);
      if (!env.isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      return callback(ApiError.forbidden('Origin is not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false, limit: '2mb' }));
app.use(cookieParser());
app.use(hpp());
app.use(sanitizeRequest);
app.use(compression());

if (!env.isTest) {
  app.use(morgan(env.isProduction ? 'combined' : 'dev'));
}

const dbStates = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      service: 'codemind-ai-api',
      version: '1.0.0',
      environment: env.nodeEnv,
      database: dbStates[mongoose.connection.readyState] || 'unknown',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString()
    }
  });
});

app.get('/api', (req, res) => {
  res.json({
    success: true,
    data: {
      name: 'CodeMind AI API',
      version: '1.0.0',
      endpoints: {
        auth: '/api/auth',
        repositories: '/api/repositories',
        ai: '/api/ai',
        architecture: '/api/architecture',
        settings: '/api/settings',
        github: '/api/github',
        design: '/api/design',
        activity: '/api/activity',
        analytics: '/api/analytics',
        admin: '/api/admin',
        health: '/api/health'
      }
    }
  });
});

app.use('/api', apiLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/repositories', repositoryRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/architecture', architectureRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/github', githubRoutes);
app.use('/api/design', designRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
