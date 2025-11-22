import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class SwitchNode extends BaseNode {
  description: INodeType = {
    name: 'Switch',
    displayName: 'Switch',
    description: 'Route items to different outputs based on rules',
    icon: 'directions',
    group: ['flow'],
    version: 1,
    defaults: {
      name: 'Switch',
      color: '#506000',
    },
    inputs: [{ type: 'main' }],
    outputs: [
      { type: 'main', displayName: 'Output 0' },
      { type: 'main', displayName: 'Output 1' },
      { type: 'main', displayName: 'Output 2' },
      { type: 'main', displayName: 'Output 3' },
    ],
    properties: [
      {
        name: 'mode',
        displayName: 'Mode',
        type: 'options',
        default: 'rules',
        options: [
          { name: 'Rules', value: 'rules' },
          { name: 'Expression', value: 'expression' },
        ],
      },
      {
        name: 'dataPropertyName',
        displayName: 'Data Property Name',
        type: 'string',
        default: 'data',
        displayOptions: {
          show: { mode: ['expression'] },
        },
        description: 'Property name to route by',
      },
      {
        name: 'rules',
        displayName: 'Routing Rules',
        type: 'fixedCollection',
        default: {},
        displayOptions: {
          show: { mode: ['rules'] },
        },
        typeOptions: {
          multipleValues: true,
        },
      },
      {
        name: 'fallbackOutput',
        displayName: 'Fallback Output',
        type: 'options',
        default: 'none',
        options: [
          { name: 'None', value: 'none' },
          { name: 'Output 0', value: '0' },
          { name: 'Output 1', value: '1' },
          { name: 'Output 2', value: '2' },
          { name: 'Output 3', value: '3' },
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
    const outputs: INodeExecutionData[][] = [[], [], [], []];

    const mode = this.getParameter<string>(parameters, 'mode', 'rules');
    const fallbackOutput = this.getParameter<string>(parameters, 'fallbackOutput', 'none');

    for (const item of inputData) {
      let outputIndex = -1;

      if (mode === 'expression') {
        const propertyName = this.getParameter<string>(parameters, 'dataPropertyName', 'data');
        const value = item.json[propertyName];

        if (typeof value === 'number' && value >= 0 && value < 4) {
          outputIndex = value;
        } else if (typeof value === 'string') {
          const num = parseInt(value, 10);
          if (!isNaN(num) && num >= 0 && num < 4) {
            outputIndex = num;
          }
        }
      } else {
        // Rules mode - evaluate rules to determine output
        const rules = this.getParameter<{ values?: Array<{ output: number; conditions: unknown[] }> }>(
          parameters,
          'rules',
          {}
        );

        if (rules.values) {
          for (const rule of rules.values) {
            // For simplicity, just use the first matching rule
            // In production, you'd evaluate the conditions
            if (rule.output >= 0 && rule.output < 4) {
              outputIndex = rule.output;
              break;
            }
          }
        }
      }

      // Apply fallback if no match
      if (outputIndex < 0 && fallbackOutput !== 'none') {
        outputIndex = parseInt(fallbackOutput, 10);
      }

      if (outputIndex >= 0 && outputIndex < 4) {
        outputs[outputIndex].push(item);
      }
    }

    return outputs;
  }
}
