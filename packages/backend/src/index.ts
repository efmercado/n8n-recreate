import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import rateLimit from 'express-rate-limit';

import { PrismaClient } from '@prisma/client';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.js';
import { workflowRouter } from './routes/workflows.js';
import { executionRouter } from './routes/executions.js';
import { credentialRouter } from './routes/credentials.js';
import { webhookRouter } from './routes/webhooks.js';
import { nodeRouter } from './routes/nodes.js';
import { userRouter } from './routes/users.js';
import { healthRouter } from './routes/health.js';
import { setupWebSocketServer } from './websocket/index.js';
import { initializeServices } from './services/index.js';

const app = express();
const httpServer = createServer(app);
const prisma = new PrismaClient();

// Initialize Socket.IO
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
});

// Middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable for development
}));
app.use(compression());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(cookieParser());
app.use(morgan('combined'));
app.use(limiter);

// Make prisma and io available to routes
app.set('prisma', prisma);
app.set('io', io);

// Routes
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', userRouter);
app.use('/api/workflows', workflowRouter);
app.use('/api/executions', executionRouter);
app.use('/api/credentials', credentialRouter);
app.use('/api/webhooks', webhookRouter);
app.use('/api/nodes', nodeRouter);

// Webhook handler endpoint
app.all('/webhook/*', webhookRouter);
app.all('/webhook-test/*', webhookRouter);

// Error handler
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: { message: 'Not found', code: 'NOT_FOUND' },
  });
});

// Initialize services and start server
async function start() {
  try {
    // Connect to database
    await prisma.$connect();
    console.log('Connected to database');

    // Initialize services (scheduler, webhooks, etc.)
    await initializeServices(prisma, io);

    // Setup WebSocket server
    setupWebSocketServer(io, prisma);

    const port = process.env.PORT || 3001;
    httpServer.listen(port, () => {
      console.log(`FlowForge server running on port ${port}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  await prisma.$disconnect();
  process.exit(0);
});

start();

export { app, prisma, io };
