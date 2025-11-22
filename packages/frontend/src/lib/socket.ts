import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/authStore';

let socket: Socket | null = null;

export function getSocket(): Socket | null {
  return socket;
}

export function connectSocket(): Socket {
  if (socket?.connected) {
    return socket;
  }

  const token = useAuthStore.getState().token;

  socket = io({
    auth: { token },
    transports: ['websocket', 'polling'],
  });

  socket.on('connect', () => {
    console.log('Socket connected');
  });

  socket.on('disconnect', () => {
    console.log('Socket disconnected');
  });

  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error);
  });

  return socket;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function subscribeToWorkflow(workflowId: string): void {
  socket?.emit('workflow:subscribe', workflowId);
}

export function unsubscribeFromWorkflow(workflowId: string): void {
  socket?.emit('workflow:unsubscribe', workflowId);
}

export function subscribeToExecution(executionId: string): void {
  socket?.emit('execution:subscribe', executionId);
}

export function unsubscribeFromExecution(executionId: string): void {
  socket?.emit('execution:unsubscribe', executionId);
}
