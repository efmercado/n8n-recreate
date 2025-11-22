import type { IWorkflowNode, INodeExecutionData, INodeType } from '@flowforge/shared';
import { NodeRegistry } from '../nodes/NodeRegistry.js';
import { ContextManager } from './ContextManager.js';
import { ExpressionEvaluator } from './ExpressionEvaluator.js';
import type { BaseNode } from '../nodes/BaseNode.js';

export interface INodeExecutorConfig {
  timeout?: number;
  maxDataSize?: number;
}

export class NodeExecutor {
  private registry: NodeRegistry;
  private expressionEvaluator: ExpressionEvaluator;
  private config: INodeExecutorConfig;

  constructor(registry: NodeRegistry, config: INodeExecutorConfig = {}) {
    this.registry = registry;
    this.expressionEvaluator = new ExpressionEvaluator();
    this.config = {
      timeout: config.timeout || 300000, // 5 minutes default
      maxDataSize: config.maxDataSize || 50 * 1024 * 1024, // 50MB default
    };
  }

  async execute(
    workflowNode: IWorkflowNode,
    inputs: INodeExecutionData[][],
    contextManager: ContextManager
  ): Promise<INodeExecutionData[][]> {
    // Get node implementation
    const nodeInstance = this.registry.getNodeInstance(workflowNode.type);
    if (!nodeInstance) {
      throw new Error(`Unknown node type: ${workflowNode.type}`);
    }

    // Resolve parameters with expressions
    const resolvedParameters = this.resolveParameters(
      workflowNode.parameters,
      contextManager,
      inputs
    );

    // Set up node context
    contextManager.setNodeContext(workflowNode.name, {
      parameters: resolvedParameters,
      credentials: workflowNode.credentials,
    });

    // Execute with timeout
    const result = await this.executeWithTimeout(
      () => nodeInstance.execute(inputs, resolvedParameters, contextManager),
      this.config.timeout!
    );

    // Validate output data size
    this.validateDataSize(result);

    return result;
  }

  private resolveParameters(
    parameters: Record<string, unknown>,
    contextManager: ContextManager,
    inputs: INodeExecutionData[][]
  ): Record<string, unknown> {
    const resolved: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(parameters)) {
      resolved[key] = this.resolveValue(value, contextManager, inputs);
    }

    return resolved;
  }

  private resolveValue(
    value: unknown,
    contextManager: ContextManager,
    inputs: INodeExecutionData[][]
  ): unknown {
    if (typeof value === 'string') {
      // Check for expression syntax {{ ... }}
      if (value.includes('{{') && value.includes('}}')) {
        return this.expressionEvaluator.evaluate(value, {
          ...contextManager.getFullContext(),
          $input: inputs[0]?.[0]?.json || {},
          $json: inputs[0]?.[0]?.json || {},
          $binary: inputs[0]?.[0]?.binary || {},
        });
      }
      return value;
    }

    if (Array.isArray(value)) {
      return value.map((item) => this.resolveValue(item, contextManager, inputs));
    }

    if (value !== null && typeof value === 'object') {
      const resolved: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        resolved[k] = this.resolveValue(v, contextManager, inputs);
      }
      return resolved;
    }

    return value;
  }

  private async executeWithTimeout<T>(
    fn: () => Promise<T>,
    timeout: number
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(new Error(`Node execution timed out after ${timeout}ms`));
      }, timeout);

      fn()
        .then((result) => {
          clearTimeout(timeoutId);
          resolve(result);
        })
        .catch((error) => {
          clearTimeout(timeoutId);
          reject(error);
        });
    });
  }

  private validateDataSize(data: INodeExecutionData[][]): void {
    const jsonStr = JSON.stringify(data);
    const size = new TextEncoder().encode(jsonStr).length;

    if (size > this.config.maxDataSize!) {
      throw new Error(
        `Output data size (${Math.round(size / 1024 / 1024)}MB) exceeds maximum allowed (${Math.round(this.config.maxDataSize! / 1024 / 1024)}MB)`
      );
    }
  }

  getNodeDescription(nodeType: string): INodeType | undefined {
    return this.registry.getNodeDescription(nodeType);
  }
}
