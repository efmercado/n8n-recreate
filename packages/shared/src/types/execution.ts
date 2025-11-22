import type { INodeExecutionData } from './node.js';

export interface IExecution {
  id: string;
  workflowId: string;
  status: ExecutionStatus;
  mode: ExecutionMode;
  startedAt: Date;
  finishedAt?: Date;
  data: IExecutionData;
  error?: IExecutionError;
  retryOf?: string;
  retrySuccessId?: string;
}

export type ExecutionStatus =
  | 'new'
  | 'running'
  | 'success'
  | 'error'
  | 'canceled'
  | 'waiting';

export type ExecutionMode =
  | 'manual'
  | 'trigger'
  | 'webhook'
  | 'schedule'
  | 'retry'
  | 'cli'
  | 'integrated';

export interface IExecutionData {
  startData?: {
    destinationNode?: string;
    runNodeFilter?: string[];
  };
  resultData: {
    runData: IRunData;
    lastNodeExecuted?: string;
    error?: IExecutionError;
  };
  executionData?: {
    contextData: Record<string, unknown>;
    nodeExecutionStack: INodeExecutionStackItem[];
    waitingExecution: IWaitingExecution;
    waitingExecutionSource: IWaitingExecutionSource;
  };
}

export interface IRunData {
  [nodeName: string]: ITaskData[];
}

export interface ITaskData {
  startTime: number;
  executionTime: number;
  executionStatus: 'success' | 'error' | 'canceled';
  data?: {
    main: INodeExecutionData[][];
  };
  error?: IExecutionError;
  source: ISourceData[];
  hints?: IExecutionHint[];
}

export interface ISourceData {
  previousNode: string;
  previousNodeOutput?: number;
  previousNodeRun?: number;
}

export interface INodeExecutionStackItem {
  node: string;
  data: {
    main: INodeExecutionData[][];
  };
  source: ISourceData[] | null;
}

export interface IWaitingExecution {
  [nodeName: string]: {
    [outputIndex: number]: INodeExecutionData[][];
  };
}

export interface IWaitingExecutionSource {
  [nodeName: string]: {
    [outputIndex: number]: ISourceData[];
  };
}

export interface IExecutionError {
  message: string;
  stack?: string;
  name?: string;
  node?: string;
  description?: string;
  context?: Record<string, unknown>;
  timestamp: number;
}

export interface IExecutionHint {
  message: string;
  type: 'info' | 'warning' | 'error';
  location?: string;
}

export interface IExecutionFlattened {
  id: string;
  workflowId: string;
  status: ExecutionStatus;
  mode: ExecutionMode;
  startedAt: string;
  finishedAt?: string;
  workflowName?: string;
}

export interface IExecutionsSummary {
  total: number;
  success: number;
  error: number;
  running: number;
  waiting: number;
}

export interface IExecutionDeleteFilter {
  deleteBefore?: Date;
  ids?: string[];
  status?: ExecutionStatus[];
}
