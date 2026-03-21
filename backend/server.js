/**
 * JudgeMind API Server
 * Express + All 16 Routes + SSE Streaming + Security Middleware
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const { connectRedis } = require('./src/db/redis');
const { runMigrations } = require('./src/db/postgres');
const { logger } = require('./src/utils/logger');
const { errorHandler } = require('./src/middleware/errorHandler');
const { globalLimiter } = require('./src/middleware/rateLimiter');
const { sanitizeAll } = require('./src/middleware/sanitize');

// Route imports
const authRoutes = require('./src/routes/auth');
const debateRoutes = require('./src/routes/debate');
const providerRoutes = require('./src/routes/providers');
const shareRoutes = require('./src/routes/share');
const userRoutes = require('./src/routes/user');

const app = express();
const PORT = process.env.PORT || 3001;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", FRONTEND_URL, 'wss:', 'ws:'],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    }
  },
  crossOriginEmbedderPolicy: false
}));

app.use(cors({
  origin: FRONTEND_URL,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting
app.use(globalLimiter);

// Body parsing
app.use(express.json({ limit: '50kb' }));
app.use(express.urlencoded({ extended: true, limit: '50kb' }));
app.use(cookieParser());

// Sanitization
app.use(sanitizeAll);

// Request logging
app.use(morgan(isProduction ? 'combined' : 'dev', {
  stream: {
    write: (message) => logger.info(message.trim())
  }
}));

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/debate', debateRoutes);
app.use('/api/debates', debateRoutes);
app.use('/api/providers', providerRoutes);
app.use('/api/share', shareRoutes);
app.use('/api/user', userRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    code: 'NOT_FOUND',
    path: req.path
  });
});

// Global error handler
app.use(errorHandler);

// Environment check
const isProduction = process.env.NODE_ENV === 'production';

// Required environment variables
const requiredEnv = [
  'JWT_SECRET',
  'REFRESH_SECRET',
  'ENCRYPTION_KEY',
  'DATABASE_URL',
  'REDIS_URL'
];

function validateEnv() {
  const missing = requiredEnv.filter(key => !process.env[key]);
  if (missing.length > 0) {
    logger.error('Missing required environment variables:', missing.join(', '));
    process.exit(1);
  }
}

// Start server
async function startServer() {
  try {
    validateEnv();
    
    // Connect to databases
    await connectRedis();
    await runMigrations();

    app.listen(PORT, () => {
      logger.info(`JudgeMind API server running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
      logger.info(`Frontend URL: ${FRONTEND_URL}`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  const { disconnectRedis } = require('./src/db/redis');
  const { closePool } = require('./src/db/postgres');
  await disconnectRedis();
  await closePool();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  const { disconnectRedis } = require('./src/db/redis');
  const { closePool } = require('./src/db/postgres');
  await disconnectRedis();
  await closePool();
  process.exit(0);
});

startServer();
