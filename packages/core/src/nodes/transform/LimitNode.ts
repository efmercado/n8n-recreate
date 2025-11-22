import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class LimitNode extends BaseNode {
  description: INodeType = {
    name: 'Limit',
    displayName: 'Limit',
    description: 'Limit the number of items',
    icon: 'minus-circle',
    group: ['transform'],
    version: 1,
    defaults: {
      name: 'Limit',
      color: '#e91e63',
    },
    inputs: [{ type: 'main' }],
    outputs: [{ type: 'main', displayName: 'Output' }],
    properties: [
      {
        name: 'maxItems',
        displayName: 'Max Items',
        type: 'number',
        default: 10,
        description: 'Maximum number of items to keep',
        typeOptions: {
          minValue: 1,
        },
      },
      {
        name: 'keep',
        displayName: 'Keep',
        type: 'options',
        default: 'firstItems',
        options: [
          { name: 'First Items', value: 'firstItems' },
          { name: 'Last Items', value: 'lastItems' },
        ],
      },
    ],
  };

  async execute(
    inputs: INodeExecutionData[][],
    parameters: Record<string, unknown>,
    context: ContextManager
  ): Promise<INodeExecutionData[][]> {
    const inputData = this.getInputData(inputs);
    const maxItems = this.getParameter<number>(parameters, 'maxItems', 10);
    const keep = this.getParameter<string>(parameters, 'keep', 'firstItems');

    let result: INodeExecutionData[];

    if (keep === 'lastItems') {
      result = inputData.slice(-maxItems);
    } else {
      result = inputData.slice(0, maxItems);
    }

    return [result];
  }
}
