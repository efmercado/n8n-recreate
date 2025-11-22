import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class ManualTrigger extends BaseNode {
  description: INodeType = {
    name: 'ManualTrigger',
    displayName: 'Manual Trigger',
    description: 'Starts the workflow when manually executed',
    icon: 'play',
    group: ['trigger'],
    version: 1,
    defaults: {
      name: 'Manual Trigger',
      color: '#00bcd4',
    },
    inputs: [],
    outputs: [{ type: 'main', displayName: 'Output' }],
    properties: [],
  };

  async execute(
    inputs: INodeExecutionData[][],
    parameters: Record<string, unknown>,
    context: ContextManager
  ): Promise<INodeExecutionData[][]> {
    const globalContext = context.getGlobalContext();
    return this.wrapOutput([
      this.createExecutionData({
        timestamp: new Date().toISOString(),
        executionId: globalContext.execution.id,
        workflowId: globalContext.workflow.id,
        input: globalContext.input,
      }),
    ]);
  }
}
