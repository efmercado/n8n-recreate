import type { INodeConnection, INodeData, INodePosition } from './node.js';

export interface IWorkflow {
  id: string;
  name: string;
  description?: string;
  active: boolean;
  nodes: IWorkflowNode[];
  connections: IWorkflowConnection[];
  settings: IWorkflowSettings;
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
  userId: string;
}

export interface IWorkflowNode {
  id: string;
  type: string;
  name: string;
  position: INodePosition;
  parameters: Record<string, unknown>;
  credentials?: Record<string, string>;
  disabled?: boolean;
  notes?: string;
  continueOnFail?: boolean;
  retryOnFail?: boolean;
  maxRetries?: number;
  waitBetweenRetries?: number;
}

export interface IWorkflowConnection {
  sourceNodeId: string;
  sourceOutputIndex: number;
  targetNodeId: string;
  targetInputIndex: number;
}

export interface IWorkflowSettings {
  timezone?: string;
  saveExecutionProgress?: boolean;
  saveManualExecutions?: boolean;
  saveDataErrorExecution?: 'all' | 'none';
  saveDataSuccessExecution?: 'all' | 'none';
  executionTimeout?: number;
  maxExecutionRetries?: number;
  callerPolicy?: 'any' | 'none' | 'workflowsFromAList';
  callerIds?: string;
}

export interface IWorkflowExecutionRequest {
  workflowId: string;
  inputData?: Record<string, unknown>;
  startNodes?: string[];
  destinationNode?: string;
}

export interface IWorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  workflow: Omit<IWorkflow, 'id' | 'createdAt' | 'updatedAt' | 'userId'>;
  popularity: number;
  createdBy: string;
}

export type WorkflowStatus = 'draft' | 'active' | 'inactive' | 'error';
