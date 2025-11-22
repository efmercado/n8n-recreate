import type { Server as SocketIOServer, Socket } from 'socket.io';
import type { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

interface IAuthUser {
  id: string;
  email: string;
  role: string;
}

export function setupWebSocketServer(io: SocketIOServer, prisma: PrismaClient): void {
  // Authentication middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const secret = process.env.JWT_SECRET || 'default-secret';
      const decoded = jwt.verify(token, secret) as IAuthUser;
      (socket as any).user = decoded;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = (socket as any).user as IAuthUser;
    console.log(`User connected: ${user.email}`);

    // Join user's room for private events
    socket.join(`user:${user.id}`);

    // Handle subscribing to workflow updates
    socket.on('workflow:subscribe', (workflowId: string) => {
      socket.join(`workflow:${workflowId}`);
    });

    socket.on('workflow:unsubscribe', (workflowId: string) => {
      socket.leave(`workflow:${workflowId}`);
    });

    // Handle subscribing to execution updates
    socket.on('execution:subscribe', (executionId: string) => {
      socket.join(`execution:${executionId}`);
    });

    socket.on('execution:unsubscribe', (executionId: string) => {
      socket.leave(`execution:${executionId}`);
    });

    // Handle ping/pong for connection health
    socket.on('ping', () => {
      socket.emit('pong');
    });

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${user.email}`);
    });
  });

  // Helper function to emit to user
  io.emitToUser = (userId: string, event: string, data: unknown) => {
    io.to(`user:${userId}`).emit(event, data);
  };

  // Helper function to emit to workflow subscribers
  io.emitToWorkflow = (workflowId: string, event: string, data: unknown) => {
    io.to(`workflow:${workflowId}`).emit(event, data);
  };

  // Helper function to emit to execution subscribers
  io.emitToExecution = (executionId: string, event: string, data: unknown) => {
    io.to(`execution:${executionId}`).emit(event, data);
  };

  console.log('WebSocket server initialized');
}

// Extend Socket.IO Server type
declare module 'socket.io' {
  interface Server {
    emitToUser(userId: string, event: string, data: unknown): void;
    emitToWorkflow(workflowId: string, event: string, data: unknown): void;
    emitToExecution(executionId: string, event: string, data: unknown): void;
  }
}
