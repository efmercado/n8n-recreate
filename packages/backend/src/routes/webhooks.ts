import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate } from '../middleware/auth.js';
import { NotFoundError } from '../middleware/errorHandler.js';

const router = Router();

// Handle webhook requests
router.all('/webhook/*', async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const path = req.path.replace('/webhook', '');
    const method = req.method;

    const webhook = await prisma.webhook.findFirst({
      where: {
        path,
        httpMethod: method,
        isActive: true,
      },
      include: {
        workflow: true,
      },
    });

    if (!webhook) {
      return res.status(404).json({
        success: false,
        error: { message: 'Webhook not found' },
      });
    }

    if (!webhook.workflow.active) {
      return res.status(503).json({
        success: false,
        error: { message: 'Workflow is not active' },
      });
    }

    // Create execution
    const execution = await prisma.execution.create({
      data: {
        workflowId: webhook.workflowId,
        userId: webhook.workflow.userId,
        status: 'RUNNING',
        mode: 'WEBHOOK',
        data: {
          startData: {
            webhookData: {
              headers: req.headers,
              query: req.query,
              params: req.params,
              body: req.body,
              method: req.method,
              path: req.path,
            },
          },
          resultData: { runData: {} },
        },
      },
    });

    // Emit execution started
    const io = req.app.get('io');
    io.to(`user:${webhook.workflow.userId}`).emit('execution:started', {
      executionId: execution.id,
      workflowId: webhook.workflowId,
      mode: 'webhook',
    });

    // Return immediate response
    res.json({
      success: true,
      message: 'Webhook received',
      executionId: execution.id,
    });
  } catch (error) {
    next(error);
  }
});

// Handle webhook test requests
router.all('/webhook-test/*', async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const path = req.path.replace('/webhook-test', '');

    const webhook = await prisma.webhook.findFirst({
      where: { path },
    });

    if (!webhook) {
      return res.status(404).json({
        success: false,
        error: { message: 'Webhook not found' },
      });
    }

    // Return test response with request data
    res.json({
      success: true,
      message: 'Webhook test received',
      data: {
        headers: req.headers,
        query: req.query,
        body: req.body,
        method: req.method,
        path: req.path,
      },
    });
  } catch (error) {
    next(error);
  }
});

// List webhooks for a workflow
router.get('/workflow/:workflowId', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { workflowId } = req.params;

    // Verify ownership
    const workflow = await prisma.workflow.findFirst({
      where: { id: workflowId, userId: req.user!.id },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow not found');
    }

    const webhooks = await prisma.webhook.findMany({
      where: { workflowId },
    });

    const baseUrl = process.env.BASE_URL || 'http://localhost:3001';

    res.json({
      success: true,
      data: webhooks.map((w) => ({
        ...w,
        url: `${baseUrl}/webhook${w.path}`,
        testUrl: `${baseUrl}/webhook-test${w.path}`,
      })),
    });
  } catch (error) {
    next(error);
  }
});

export { router as webhookRouter };
