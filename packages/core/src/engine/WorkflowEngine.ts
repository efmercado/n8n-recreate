import type {
  IWorkflow,
  IWorkflowNode,
  IWorkflowConnection,
  IExecution,
  IExecutionData,
  IRunData,
  ITaskData,
  INodeExecutionData,
  ExecutionStatus,
  ExecutionMode,
} from '@flowforge/shared';
import { generateUUID, getExecutionOrder, findStartNodes } from '@flowforge/shared';
import { NodeExecutor } from './NodeExecutor.js';
import { ContextManager } from './ContextManager.js';
import { FlowForgeEventEmitter } from '../events/EventEmitter.js';

export interface IWorkflowEngineConfig {
  maxExecutionTime?: number;
  maxNodes?: number;
  allowedNodes?: string[];
  blockedNodes?: string[];
}

export interface IExecutionContext {
  workflow: IWorkflow;
  execution: IExecution;
  runData: IRunData;
  contextManager: ContextManager;
  abortController: AbortController;
}

export class WorkflowEngine extends FlowForgeEventEmitter {
  private nodeExecutor: NodeExecutor;
  private config: IWorkflowEngineConfig;
  private activeExecutions: Map<string, IExecutionContext> = new Map();

  constructor(nodeExecutor: NodeExecutor, config: IWorkflowEngineConfig = {}) {
    super();
    this.nodeExecutor = nodeExecutor;
    this.config = {
      maxExecutionTime: config.maxExecutionTime || 3600000, // 1 hour default
      maxNodes: config.maxNodes || 1000,
      ...config,
    };
  }

  async execute(
    workflow: IWorkflow,
    options: {
      mode?: ExecutionMode;
      inputData?: Record<string, unknown>;
      startNodes?: string[];
      destinationNode?: string;
    } = {}
  ): Promise<IExecution> {
    const executionId = generateUUID();
    const { mode = 'manual', inputData = {}, startNodes, destinationNode } = options;

    // Create execution record
    const execution: IExecution = {
      id: executionId,
      workflowId: workflow.id,
      status: 'running',
      mode,
      startedAt: new Date(),
      data: {
        startData: {
          destinationNode,
          runNodeFilter: startNodes,
        },
        resultData: {
          runData: {},
        },
      },
    };

    // Create context manager
    const contextManager = new ContextManager();
    contextManager.setGlobalContext({
      workflow: {
        id: workflow.id,
        name: workflow.name,
        active: workflow.active,
      },
      execution: {
        id: executionId,
        mode,
      },
      input: inputData,
    });

    // Create abort controller for timeout/cancellation
    const abortController = new AbortController();

    // Store execution context
    const context: IExecutionContext = {
      workflow,
      execution,
      runData: {},
      contextManager,
      abortController,
    };
    this.activeExecutions.set(executionId, context);

    // Set timeout
    const timeoutId = setTimeout(() => {
      this.cancel(executionId, 'Execution timeout exceeded');
    }, this.config.maxExecutionTime);

    try {
      this.emit('execution:started', { executionId, workflowId: workflow.id, mode });

      // Determine start nodes
      const nodesToStart = startNodes
        ? workflow.nodes.filter((n) => startNodes.includes(n.id))
        : findStartNodes(workflow.nodes, workflow.connections);

      if (nodesToStart.length === 0) {
        throw new Error('No start nodes found in workflow');
      }

      // Execute workflow
      await this.executeNodes(context, nodesToStart, inputData);

      // Update execution status
      execution.status = 'success';
      execution.finishedAt = new Date();
      execution.data.resultData.runData = context.runData;
      execution.data.resultData.lastNodeExecuted = this.getLastExecutedNode(context.runData);

      this.emit('execution:completed', {
        executionId,
        workflowId: workflow.id,
        status: 'success',
        runData: context.runData,
      });
    } catch (error) {
      const errorObj = error as Error;
      execution.status = 'error';
      execution.finishedAt = new Date();
      execution.error = {
        message: errorObj.message,
        stack: errorObj.stack,
        name: errorObj.name,
        timestamp: Date.now(),
      };
      execution.data.resultData.runData = context.runData;
      execution.data.resultData.error = execution.error;

      this.emit('execution:error', {
        executionId,
        workflowId: workflow.id,
        error: execution.error,
      });
    } finally {
      clearTimeout(timeoutId);
      this.activeExecutions.delete(executionId);
    }

    return execution;
  }

  private async executeNodes(
    context: IExecutionContext,
    nodes: IWorkflowNode[],
    inputData: Record<string, unknown>
  ): Promise<void> {
    const { workflow, abortController } = context;
    const executionOrder = getExecutionOrder(workflow.nodes, workflow.connections);
    const nodeMap = new Map(workflow.nodes.map((n) => [n.id, n]));
    const connectionMap = this.buildConnectionMap(workflow.connections);

    // Execute nodes in order
    const pendingNodes = new Set(executionOrder);
    const completedNodes = new Set<string>();
    const nodeInputs = new Map<string, INodeExecutionData[][]>();

    // Initialize inputs for start nodes
    for (const node of nodes) {
      nodeInputs.set(node.id, [[{ json: inputData }]]);
      if (!pendingNodes.has(node.id)) {
        pendingNodes.add(node.id);
      }
    }

    while (pendingNodes.size > 0) {
      // Check for cancellation
      if (abortController.signal.aborted) {
        throw new Error('Execution was cancelled');
      }

      // Find nodes that are ready to execute
      const readyNodes: string[] = [];
      for (const nodeId of pendingNodes) {
        const incomingConnections = connectionMap.incoming.get(nodeId) || [];

        // Check if all incoming nodes have completed (or if this is a start node)
        const isReady =
          incomingConnections.length === 0 ||
          incomingConnections.every((conn) => completedNodes.has(conn.sourceNodeId));

        if (isReady) {
          readyNodes.push(nodeId);
        }
      }

      if (readyNodes.length === 0) {
        // No more nodes ready to execute
        break;
      }

      // Execute ready nodes in parallel
      await Promise.all(
        readyNodes.map(async (nodeId) => {
          const node = nodeMap.get(nodeId);
          if (!node || node.disabled) {
            pendingNodes.delete(nodeId);
            completedNodes.add(nodeId);
            return;
          }

          // Get input data from incoming connections
          const inputs = this.gatherNodeInputs(nodeId, connectionMap, context.runData, nodeInputs);
          nodeInputs.set(nodeId, inputs);

          // Execute node
          const taskData = await this.executeNode(context, node, inputs);
          context.runData[node.name] = [taskData];

          // Mark as completed
          pendingNodes.delete(nodeId);
          completedNodes.add(nodeId);

          // Propagate outputs to connected nodes
          if (taskData.data) {
            const outgoingConnections = connectionMap.outgoing.get(nodeId) || [];
            for (const conn of outgoingConnections) {
              const outputData = taskData.data.main[conn.sourceOutputIndex] || [];
              const existingInputs = nodeInputs.get(conn.targetNodeId) || [];
              existingInputs[conn.targetInputIndex] = outputData;
              nodeInputs.set(conn.targetNodeId, existingInputs);
            }
          }
        })
      );
    }
  }

  private async executeNode(
    context: IExecutionContext,
    node: IWorkflowNode,
    inputs: INodeExecutionData[][]
  ): Promise<ITaskData> {
    const startTime = Date.now();

    this.emit('node:executing', {
      executionId: context.execution.id,
      workflowId: context.workflow.id,
      nodeName: node.name,
      nodeType: node.type,
    });

    try {
      // Execute the node
      const outputs = await this.nodeExecutor.execute(node, inputs, context.contextManager);

      const taskData: ITaskData = {
        startTime,
        executionTime: Date.now() - startTime,
        executionStatus: 'success',
        data: { main: outputs },
        source: [],
      };

      this.emit('node:completed', {
        executionId: context.execution.id,
        workflowId: context.workflow.id,
        nodeName: node.name,
        nodeType: node.type,
        executionTime: taskData.executionTime,
      });

      return taskData;
    } catch (error) {
      const errorObj = error as Error;
      const taskData: ITaskData = {
        startTime,
        executionTime: Date.now() - startTime,
        executionStatus: 'error',
        error: {
          message: errorObj.message,
          stack: errorObj.stack,
          name: errorObj.name,
          node: node.name,
          timestamp: Date.now(),
        },
        source: [],
      };

      this.emit('node:error', {
        executionId: context.execution.id,
        workflowId: context.workflow.id,
        nodeName: node.name,
        nodeType: node.type,
        error: taskData.error,
      });

      // Check if we should continue on fail
      if (node.continueOnFail) {
        taskData.executionStatus = 'success';
        taskData.data = {
          main: [[{ json: { error: errorObj.message } }]],
        };
        return taskData;
      }

      // Check for retry
      if (node.retryOnFail && node.maxRetries && node.maxRetries > 0) {
        // Implement retry logic
        const waitTime = node.waitBetweenRetries || 1000;
        await new Promise((resolve) => setTimeout(resolve, waitTime));
        // This would need proper retry tracking
      }

      throw error;
    }
  }

  private buildConnectionMap(connections: IWorkflowConnection[]): {
    incoming: Map<string, IWorkflowConnection[]>;
    outgoing: Map<string, IWorkflowConnection[]>;
  } {
    const incoming = new Map<string, IWorkflowConnection[]>();
    const outgoing = new Map<string, IWorkflowConnection[]>();

    for (const conn of connections) {
      // Outgoing from source
      if (!outgoing.has(conn.sourceNodeId)) {
        outgoing.set(conn.sourceNodeId, []);
      }
      outgoing.get(conn.sourceNodeId)!.push(conn);

      // Incoming to target
      if (!incoming.has(conn.targetNodeId)) {
        incoming.set(conn.targetNodeId, []);
      }
      incoming.get(conn.targetNodeId)!.push(conn);
    }

    return { incoming, outgoing };
  }

  private gatherNodeInputs(
    nodeId: string,
    connectionMap: ReturnType<typeof this.buildConnectionMap>,
    runData: IRunData,
    nodeInputs: Map<string, INodeExecutionData[][]>
  ): INodeExecutionData[][] {
    const inputs = nodeInputs.get(nodeId) || [];
    const incomingConnections = connectionMap.incoming.get(nodeId) || [];

    for (const conn of incomingConnections) {
      const sourceNode = Object.entries(runData).find(
        ([, data]) => data[0]?.source?.some((s) => s.previousNode === conn.sourceNodeId)
      );

      if (sourceNode) {
        const sourceData = sourceNode[1][0]?.data?.main[conn.sourceOutputIndex] || [];
        inputs[conn.targetInputIndex] = sourceData;
      }
    }

    return inputs.length > 0 ? inputs : [[{ json: {} }]];
  }

  private getLastExecutedNode(runData: IRunData): string | undefined {
    let lastNode: string | undefined;
    let lastTime = 0;

    for (const [nodeName, data] of Object.entries(runData)) {
      const nodeData = data[0];
      if (nodeData && nodeData.startTime + nodeData.executionTime > lastTime) {
        lastTime = nodeData.startTime + nodeData.executionTime;
        lastNode = nodeName;
      }
    }

    return lastNode;
  }

  async cancel(executionId: string, reason = 'Execution cancelled by user'): Promise<boolean> {
    const context = this.activeExecutions.get(executionId);
    if (!context) {
      return false;
    }

    context.abortController.abort();
    context.execution.status = 'canceled';
    context.execution.finishedAt = new Date();
    context.execution.error = {
      message: reason,
      timestamp: Date.now(),
    };

    this.emit('execution:canceled', {
      executionId,
      workflowId: context.workflow.id,
      reason,
    });

    return true;
  }

  getActiveExecutions(): string[] {
    return Array.from(this.activeExecutions.keys());
  }

  getExecutionStatus(executionId: string): ExecutionStatus | undefined {
    const context = this.activeExecutions.get(executionId);
    return context?.execution.status;
  }
}
