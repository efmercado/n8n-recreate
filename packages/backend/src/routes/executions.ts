import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate } from '../middleware/auth.js';
import { NotFoundError } from '../middleware/errorHandler.js';

const router = Router();

// List executions
router.get('/', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const {
      page = '1',
      pageSize = '20',
      workflowId,
      status,
      mode,
      startDate,
      endDate,
    } = req.query;

    const where: any = { userId: req.user!.id };

    if (workflowId) {
      where.workflowId = workflowId;
    }

    if (status) {
      where.status = status;
    }

    if (mode) {
      where.mode = mode;
    }

    if (startDate || endDate) {
      where.startedAt = {};
      if (startDate) {
        where.startedAt.gte = new Date(startDate as string);
      }
      if (endDate) {
        where.startedAt.lte = new Date(endDate as string);
      }
    }

    const [executions, total] = await Promise.all([
      prisma.execution.findMany({
        where,
        skip: (parseInt(page as string) - 1) * parseInt(pageSize as string),
        take: parseInt(pageSize as string),
        orderBy: { startedAt: 'desc' },
        select: {
          id: true,
          workflowId: true,
          status: true,
          mode: true,
          startedAt: true,
          finishedAt: true,
          error: true,
          workflow: {
            select: {
              name: true,
            },
          },
        },
      }),
      prisma.execution.count({ where }),
    ]);

    res.json({
      success: true,
      data: executions.map((e) => ({
        ...e,
        workflowName: e.workflow?.name,
        workflow: undefined,
      })),
      pagination: {
        page: parseInt(page as string),
        pageSize: parseInt(pageSize as string),
        total,
        totalPages: Math.ceil(total / parseInt(pageSize as string)),
        hasMore: parseInt(page as string) * parseInt(pageSize as string) < total,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get execution summary
router.get('/summary', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { workflowId } = req.query;

    const where: any = { userId: req.user!.id };
    if (workflowId) {
      where.workflowId = workflowId;
    }

    const [total, success, error, running, waiting] = await Promise.all([
      prisma.execution.count({ where }),
      prisma.execution.count({ where: { ...where, status: 'SUCCESS' } }),
      prisma.execution.count({ where: { ...where, status: 'ERROR' } }),
      prisma.execution.count({ where: { ...where, status: 'RUNNING' } }),
      prisma.execution.count({ where: { ...where, status: 'WAITING' } }),
    ]);

    res.json({
      success: true,
      data: { total, success, error, running, waiting },
    });
  } catch (error) {
    next(error);
  }
});

// Get single execution
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const execution = await prisma.execution.findFirst({
      where: { id, userId: req.user!.id },
      include: {
        workflow: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!execution) {
      throw new NotFoundError('Execution not found');
    }

    res.json({ success: true, data: execution });
  } catch (error) {
    next(error);
  }
});

// Stop execution
router.post('/:id/stop', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const execution = await prisma.execution.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!execution) {
      throw new NotFoundError('Execution not found');
    }

    if (execution.status !== 'RUNNING') {
      return res.json({
        success: false,
        error: { message: 'Execution is not running' },
      });
    }

    // Update status
    const updated = await prisma.execution.update({
      where: { id },
      data: {
        status: 'CANCELED',
        finishedAt: new Date(),
        error: { message: 'Execution stopped by user' } as any,
      },
    });

    // Emit stop event
    const io = req.app.get('io');
    io.to(`user:${req.user!.id}`).emit('execution:stopped', { executionId: id });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
});

// Retry execution
router.post('/:id/retry', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const original = await prisma.execution.findFirst({
      where: { id, userId: req.user!.id },
      include: { workflow: true },
    });

    if (!original) {
      throw new NotFoundError('Execution not found');
    }

    // Create new execution
    const execution = await prisma.execution.create({
      data: {
        workflowId: original.workflowId,
        userId: req.user!.id,
        status: 'RUNNING',
        mode: 'RETRY',
        data: original.data as any,
        retryOf: original.id,
      },
    });

    // Update original with retry reference
    await prisma.execution.update({
      where: { id: original.id },
      data: { retrySuccessId: execution.id },
    });

    // Emit execution started event
    const io = req.app.get('io');
    io.to(`user:${req.user!.id}`).emit('execution:started', {
      executionId: execution.id,
      workflowId: original.workflowId,
    });

    res.json({ success: true, data: { executionId: execution.id } });
  } catch (error) {
    next(error);
  }
});

// Delete execution
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const execution = await prisma.execution.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!execution) {
      throw new NotFoundError('Execution not found');
    }

    await prisma.execution.delete({ where: { id } });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// Bulk delete executions
router.post('/bulk-delete', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { ids, olderThan, status } = req.body;

    const where: any = { userId: req.user!.id };

    if (ids && Array.isArray(ids)) {
      where.id = { in: ids };
    }

    if (olderThan) {
      where.startedAt = { lt: new Date(olderThan) };
    }

    if (status) {
      where.status = status;
    }

    const result = await prisma.execution.deleteMany({ where });

    res.json({ success: true, data: { deleted: result.count } });
  } catch (error) {
    next(error);
  }
});

export { router as executionRouter };
