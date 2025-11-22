import type { PrismaClient } from '@prisma/client';
import type { Server as SocketIOServer } from 'socket.io';
import { Scheduler, WebhookManager, WorkflowEngine, NodeExecutor, NodeRegistry, globalNodeRegistry } from '@flowforge/core';

let scheduler: Scheduler;
let webhookManager: WebhookManager;
let workflowEngine: WorkflowEngine;

export async function initializeServices(
  prisma: PrismaClient,
  io: SocketIOServer
): Promise<void> {
  console.log('Initializing services...');

  // Initialize scheduler
  scheduler = new Scheduler({
    checkInterval: 1000,
    maxConcurrentJobs: 10,
  });

  // Initialize webhook manager
  const baseUrl = process.env.BASE_URL || 'http://localhost:3001';
  webhookManager = new WebhookManager(baseUrl);

  // Initialize workflow engine
  const nodeExecutor = new NodeExecutor(globalNodeRegistry);
  workflowEngine = new WorkflowEngine(nodeExecutor);

  // Set up event handlers
  setupEventHandlers(prisma, io);

  // Load active schedules from database
  await loadActiveSchedules(prisma);

  // Load active webhooks from database
  await loadActiveWebhooks(prisma);

  // Start scheduler
  scheduler.start();

  console.log('Services initialized');
}

function setupEventHandlers(prisma: PrismaClient, io: SocketIOServer): void {
  // Scheduler events
  scheduler.on('job:execute', async (data: { jobId: string; workflowId: string }) => {
    try {
      const workflow = await prisma.workflow.findUnique({
        where: { id: data.workflowId },
      });

      if (!workflow || !workflow.active) {
        return;
      }

      // Create execution
      const execution = await prisma.execution.create({
        data: {
          workflowId: workflow.id,
          userId: workflow.userId,
          status: 'RUNNING',
          mode: 'SCHEDULE',
          data: {
            startData: {},
            resultData: { runData: {} },
          },
        },
      });

      // Emit execution started
      io.to(`user:${workflow.userId}`).emit('execution:started', {
        executionId: execution.id,
        workflowId: workflow.id,
        mode: 'schedule',
      });

      // Update schedule last run
      await prisma.schedule.updateMany({
        where: { workflowId: workflow.id },
        data: {
          lastRun: new Date(),
          nextRun: scheduler.getJob(data.jobId)?.nextRun,
        },
      });
    } catch (error) {
      console.error('Schedule execution error:', error);
    }
  });

  // Webhook events
  webhookManager.on('webhook:triggered', async (data: {
    webhookId: string;
    workflowId: string;
    nodeId: string;
    request: unknown;
  }) => {
    // This is handled in the webhook route directly
    console.log('Webhook triggered:', data.webhookId);
  });

  // Workflow engine events
  workflowEngine.on('execution:started', (data) => {
    io.to(`execution:${data.executionId}`).emit('execution:started', data);
  });

  workflowEngine.on('execution:completed', async (data) => {
    try {
      await prisma.execution.update({
        where: { id: data.executionId },
        data: {
          status: 'SUCCESS',
          finishedAt: new Date(),
          data: {
            resultData: { runData: data.runData },
          },
        },
      });

      io.to(`execution:${data.executionId}`).emit('execution:completed', data);
    } catch (error) {
      console.error('Error updating execution:', error);
    }
  });

  workflowEngine.on('execution:error', async (data) => {
    try {
      await prisma.execution.update({
        where: { id: data.executionId },
        data: {
          status: 'ERROR',
          finishedAt: new Date(),
          error: data.error as any,
        },
      });

      io.to(`execution:${data.executionId}`).emit('execution:error', data);
    } catch (error) {
      console.error('Error updating execution:', error);
    }
  });

  workflowEngine.on('node:executing', (data) => {
    io.to(`execution:${data.executionId}`).emit('node:executing', data);
  });

  workflowEngine.on('node:completed', (data) => {
    io.to(`execution:${data.executionId}`).emit('node:completed', data);
  });

  workflowEngine.on('node:error', (data) => {
    io.to(`execution:${data.executionId}`).emit('node:error', data);
  });
}

async function loadActiveSchedules(prisma: PrismaClient): Promise<void> {
  const schedules = await prisma.schedule.findMany({
    where: { isActive: true },
    include: { workflow: true },
  });

  for (const schedule of schedules) {
    if (!schedule.workflow.active) continue;

    scheduler.addJob({
      id: schedule.id,
      workflowId: schedule.workflowId,
      schedule: schedule.cronExpr,
      timezone: schedule.timezone,
      enabled: true,
    });
  }

  console.log(`Loaded ${schedules.length} active schedules`);
}

async function loadActiveWebhooks(prisma: PrismaClient): Promise<void> {
  const webhooks = await prisma.webhook.findMany({
    where: { isActive: true },
  });

  for (const webhook of webhooks) {
    webhookManager.register({
      workflowId: webhook.workflowId,
      nodeId: webhook.nodeId,
      path: webhook.path,
      httpMethod: webhook.httpMethod,
    });
  }

  console.log(`Loaded ${webhooks.length} active webhooks`);
}

export { scheduler, webhookManager, workflowEngine };
