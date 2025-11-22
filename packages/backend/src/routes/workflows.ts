import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { NotFoundError, BadRequestError } from '../middleware/errorHandler.js';
import { validateWorkflow } from '@flowforge/shared';

const router = Router();

const workflowSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  active: z.boolean().optional().default(false),
  nodes: z.array(z.any()).optional().default([]),
  connections: z.array(z.any()).optional().default([]),
  settings: z.record(z.any()).optional().default({}),
  tags: z.array(z.string()).optional().default([]),
});

// List workflows
router.get('/', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { page = '1', pageSize = '20', search, active, tags } = req.query;

    const where: any = { userId: req.user!.id };

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { description: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (active !== undefined) {
      where.active = active === 'true';
    }

    if (tags) {
      const tagArray = (tags as string).split(',');
      where.tags = { hasSome: tagArray };
    }

    const [workflows, total] = await Promise.all([
      prisma.workflow.findMany({
        where,
        skip: (parseInt(page as string) - 1) * parseInt(pageSize as string),
        take: parseInt(pageSize as string),
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          name: true,
          description: true,
          active: true,
          tags: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: { executions: true },
          },
        },
      }),
      prisma.workflow.count({ where }),
    ]);

    res.json({
      success: true,
      data: workflows,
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

// Get single workflow
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const workflow = await prisma.workflow.findFirst({
      where: { id, userId: req.user!.id },
      include: {
        webhooks: true,
        schedules: true,
        _count: {
          select: { executions: true },
        },
      },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow not found');
    }

    res.json({ success: true, data: workflow });
  } catch (error) {
    next(error);
  }
});

// Create workflow
router.post('/', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const data = workflowSchema.parse(req.body);

    // Validate workflow
    const validation = validateWorkflow({
      name: data.name,
      nodes: data.nodes as any,
      connections: data.connections as any,
      active: data.active,
    });

    if (!validation.valid) {
      throw new BadRequestError('Invalid workflow', { errors: validation.errors });
    }

    const workflow = await prisma.workflow.create({
      data: {
        ...data,
        nodes: data.nodes as any,
        connections: data.connections as any,
        settings: data.settings as any,
        userId: req.user!.id,
      },
    });

    res.status(201).json({ success: true, data: workflow });
  } catch (error) {
    next(error);
  }
});

// Update workflow
router.put('/:id', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;
    const data = workflowSchema.partial().parse(req.body);

    // Check ownership
    const existing = await prisma.workflow.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!existing) {
      throw new NotFoundError('Workflow not found');
    }

    // Validate if nodes/connections changed
    if (data.nodes || data.connections) {
      const validation = validateWorkflow({
        name: data.name || existing.name,
        nodes: (data.nodes || existing.nodes) as any,
        connections: (data.connections || existing.connections) as any,
        active: data.active ?? existing.active,
      });

      if (!validation.valid) {
        throw new BadRequestError('Invalid workflow', { errors: validation.errors });
      }
    }

    const workflow = await prisma.workflow.update({
      where: { id },
      data: {
        ...data,
        nodes: data.nodes as any,
        connections: data.connections as any,
        settings: data.settings as any,
      },
    });

    // Emit update event
    const io = req.app.get('io');
    io.to(`user:${req.user!.id}`).emit('workflow:updated', { workflowId: id });

    res.json({ success: true, data: workflow });
  } catch (error) {
    next(error);
  }
});

// Delete workflow
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const workflow = await prisma.workflow.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow not found');
    }

    await prisma.workflow.delete({ where: { id } });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// Activate workflow
router.post('/:id/activate', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const workflow = await prisma.workflow.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow not found');
    }

    // Validate before activation
    const validation = validateWorkflow({
      name: workflow.name,
      nodes: workflow.nodes as any,
      connections: workflow.connections as any,
      active: true,
    });

    if (!validation.valid) {
      throw new BadRequestError('Cannot activate invalid workflow', {
        errors: validation.errors,
      });
    }

    const updated = await prisma.workflow.update({
      where: { id },
      data: { active: true },
    });

    // Emit activation event
    const io = req.app.get('io');
    io.to(`user:${req.user!.id}`).emit('workflow:activated', { workflowId: id });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
});

// Deactivate workflow
router.post('/:id/deactivate', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const workflow = await prisma.workflow.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow not found');
    }

    const updated = await prisma.workflow.update({
      where: { id },
      data: { active: false },
    });

    // Emit deactivation event
    const io = req.app.get('io');
    io.to(`user:${req.user!.id}`).emit('workflow:deactivated', { workflowId: id });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
});

// Duplicate workflow
router.post('/:id/duplicate', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;
    const { name } = req.body;

    const original = await prisma.workflow.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!original) {
      throw new NotFoundError('Workflow not found');
    }

    const duplicate = await prisma.workflow.create({
      data: {
        name: name || `${original.name} (Copy)`,
        description: original.description,
        nodes: original.nodes as any,
        connections: original.connections as any,
        settings: original.settings as any,
        tags: original.tags,
        active: false,
        userId: req.user!.id,
      },
    });

    res.status(201).json({ success: true, data: duplicate });
  } catch (error) {
    next(error);
  }
});

// Execute workflow manually
router.post('/:id/execute', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;
    const { inputData, startNodes } = req.body;

    const workflow = await prisma.workflow.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow not found');
    }

    // Create execution record
    const execution = await prisma.execution.create({
      data: {
        workflowId: id,
        userId: req.user!.id,
        status: 'RUNNING',
        mode: 'MANUAL',
        data: {
          startData: { inputData, startNodes },
          resultData: { runData: {} },
        },
      },
    });

    // Emit execution started event
    const io = req.app.get('io');
    io.to(`user:${req.user!.id}`).emit('execution:started', {
      executionId: execution.id,
      workflowId: id,
    });

    // Execute workflow (this would be handled by the execution service)
    // For now, just return the execution ID
    res.json({ success: true, data: { executionId: execution.id } });
  } catch (error) {
    next(error);
  }
});

export { router as workflowRouter };
