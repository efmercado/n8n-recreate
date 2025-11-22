export interface IApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: IApiError;
  pagination?: IPagination;
}

export interface IApiError {
  message: string;
  code?: string;
  details?: Record<string, unknown>;
  stack?: string;
}

export interface IPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface IPaginationParams {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface IFilterParams {
  search?: string;
  status?: string;
  tags?: string[];
  startDate?: string;
  endDate?: string;
}

export interface IWebhookRequest {
  method: string;
  headers: Record<string, string>;
  params: Record<string, string>;
  query: Record<string, string>;
  body: unknown;
  rawBody?: Buffer;
}

export interface IWebhookResponse {
  statusCode: number;
  headers?: Record<string, string>;
  body?: unknown;
}

export interface IHealthCheck {
  status: 'healthy' | 'unhealthy' | 'degraded';
  version: string;
  uptime: number;
  timestamp: Date;
  services: IServiceHealth[];
}

export interface IServiceHealth {
  name: string;
  status: 'healthy' | 'unhealthy';
  responseTime?: number;
  error?: string;
}

export interface IMetrics {
  executions: {
    total: number;
    success: number;
    error: number;
    running: number;
  };
  workflows: {
    total: number;
    active: number;
  };
  users: {
    total: number;
  };
  system: {
    cpuUsage: number;
    memoryUsage: number;
    uptime: number;
  };
}

export interface IWebSocketMessage {
  type: WebSocketMessageType;
  payload: unknown;
}

export type WebSocketMessageType =
  | 'execution:started'
  | 'execution:progress'
  | 'execution:completed'
  | 'execution:error'
  | 'workflow:activated'
  | 'workflow:deactivated'
  | 'workflow:updated'
  | 'node:executing'
  | 'node:completed'
  | 'node:error';

export interface IExecutionProgressPayload {
  executionId: string;
  workflowId: string;
  nodeName: string;
  status: 'running' | 'success' | 'error';
  data?: unknown;
}
