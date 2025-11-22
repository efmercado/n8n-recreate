import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import crypto from 'crypto';
import { authenticate, requireOwner } from '../middleware/auth.js';
import { NotFoundError, BadRequestError } from '../middleware/errorHandler.js';

const router = Router();

// Update current user
router.put('/me', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;

    const schema = z.object({
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      settings: z.record(z.any()).optional(),
    });

    const data = schema.parse(req.body);

    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isOwner: true,
        settings: true,
        createdAt: true,
      },
    });

    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
});

// List all users (admin only)
router.get('/', authenticate, requireOwner, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;

    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isOwner: true,
        createdAt: true,
        lastLoginAt: true,
        _count: {
          select: {
            workflows: true,
            executions: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
});

// Create API key
router.post('/api-keys', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;

    const schema = z.object({
      label: z.string().min(1).max(100),
    });

    const { label } = schema.parse(req.body);

    // Generate API key
    const apiKey = `ff_${crypto.randomBytes(32).toString('hex')}`;
    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

    const record = await prisma.apiKey.create({
      data: {
        userId: req.user!.id,
        label,
        keyHash,
      },
      select: {
        id: true,
        label: true,
        createdAt: true,
      },
    });

    // Return the API key only once
    res.status(201).json({
      success: true,
      data: {
        ...record,
        apiKey, // Only returned on creation
      },
    });
  } catch (error) {
    next(error);
  }
});

// List API keys
router.get('/api-keys', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;

    const apiKeys = await prisma.apiKey.findMany({
      where: { userId: req.user!.id },
      select: {
        id: true,
        label: true,
        lastUsedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: apiKeys });
  } catch (error) {
    next(error);
  }
});

// Delete API key
router.delete('/api-keys/:id', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const apiKey = await prisma.apiKey.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!apiKey) {
      throw new NotFoundError('API key not found');
    }

    await prisma.apiKey.delete({ where: { id } });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// Get sessions
router.get('/sessions', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;

    const sessions = await prisma.session.findMany({
      where: { userId: req.user!.id },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: sessions });
  } catch (error) {
    next(error);
  }
});

// Revoke session
router.delete('/sessions/:id', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const session = await prisma.session.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    await prisma.session.delete({ where: { id } });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export { router as userRouter };
