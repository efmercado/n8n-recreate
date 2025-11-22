import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import os from 'os';

const router = Router();
const startTime = Date.now();

// Health check
router.get('/', async (req, res) => {
  const prisma = req.app.get('prisma') as PrismaClient;

  const services = [];

  // Check database
  try {
    await prisma.$queryRaw`SELECT 1`;
    services.push({ name: 'database', status: 'healthy' });
  } catch {
    services.push({ name: 'database', status: 'unhealthy', error: 'Connection failed' });
  }

  const allHealthy = services.every((s) => s.status === 'healthy');

  res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? 'healthy' : 'unhealthy',
    version: process.env.npm_package_version || '1.0.0',
    uptime: Math.floor((Date.now() - startTime) / 1000),
    timestamp: new Date().toISOString(),
    services,
  });
});

// Readiness check
router.get('/ready', async (req, res) => {
  const prisma = req.app.get('prisma') as PrismaClient;

  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ready: true });
  } catch {
    res.status(503).json({ ready: false });
  }
});

// Liveness check
router.get('/live', (req, res) => {
  res.json({ live: true });
});

// Metrics
router.get('/metrics', async (req, res) => {
  const prisma = req.app.get('prisma') as PrismaClient;

  const [
    workflowCount,
    activeWorkflowCount,
    executionCount,
    userCount,
  ] = await Promise.all([
    prisma.workflow.count(),
    prisma.workflow.count({ where: { active: true } }),
    prisma.execution.count(),
    prisma.user.count(),
  ]);

  res.json({
    executions: {
      total: executionCount,
    },
    workflows: {
      total: workflowCount,
      active: activeWorkflowCount,
    },
    users: {
      total: userCount,
    },
    system: {
      cpuUsage: os.loadavg()[0],
      memoryUsage: process.memoryUsage().heapUsed / 1024 / 1024,
      uptime: Math.floor((Date.now() - startTime) / 1000),
    },
  });
});

export { router as healthRouter };
