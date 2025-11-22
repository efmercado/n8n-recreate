import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class SetNode extends BaseNode {
  description: INodeType = {
    name: 'Set',
    displayName: 'Set',
    description: 'Set or modify data fields',
    icon: 'edit',
    group: ['transform'],
    version: 1,
    defaults: {
      name: 'Set',
      color: '#9c27b0',
    },
    inputs: [{ type: 'main' }],
    outputs: [{ type: 'main', displayName: 'Output' }],
    properties: [
      {
        name: 'mode',
        displayName: 'Mode',
        type: 'options',
        default: 'manual',
        options: [
          { name: 'Manual Mapping', value: 'manual' },
          { name: 'JSON', value: 'json' },
        ],
      },
      {
        name: 'keepOnlySet',
        displayName: 'Keep Only Set',
        type: 'boolean',
        default: false,
        description: 'Only keep the fields that are set, remove all others',
      },
      {
        name: 'fields',
        displayName: 'Fields to Set',
        type: 'fixedCollection',
        default: {},
        displayOptions: {
          show: { mode: ['manual'] },
        },
        typeOptions: {
          multipleValues: true,
          multipleValueButtonText: 'Add Field',
        },
      },
      {
        name: 'jsonOutput',
        displayName: 'JSON Output',
        type: 'json',
        default: '{}',
        displayOptions: {
          show: { mode: ['json'] },
        },
        description: 'JSON object to output',
      },
      {
        name: 'duplicateItem',
        displayName: 'Duplicate Item',
        type: 'boolean',
        default: false,
        description: 'Create a new item instead of modifying the existing one',
      },
    ],
  };

  async execute(
    inputs: INodeExecutionData[][],
    parameters: Record<string, unknown>,
    context: ContextManager
  ): Promise<INodeExecutionData[][]> {
    const mode = this.getParameter<string>(parameters, 'mode', 'manual');
    const keepOnlySet = this.getParameter<boolean>(parameters, 'keepOnlySet', false);
    const inputData = this.getInputData(inputs);
    const results: INodeExecutionData[] = [];

    for (const item of inputData) {
      let newJson: Record<string, unknown>;

      if (mode === 'json') {
        const jsonOutput = this.getParameter<string | Record<string, unknown>>(
          parameters,
          'jsonOutput',
          {}
        );

        if (typeof jsonOutput === 'string') {
          try {
            newJson = JSON.parse(jsonOutput);
          } catch {
            throw new Error('Invalid JSON in output');
          }
        } else {
          newJson = jsonOutput;
        }

        if (!keepOnlySet) {
          newJson = { ...item.json, ...newJson };
        }
      } else {
        const fields = this.getParameter<{ values?: Array<{ name: string; value: unknown }> }>(
          parameters,
          'fields',
          {}
        );

        if (keepOnlySet) {
          newJson = {};
        } else {
          newJson = { ...item.json };
        }

        if (fields.values) {
          for (const field of fields.values) {
            if (field.name) {
              this.setNestedValue(newJson, field.name, field.value);
            }
          }
        }
      }

      results.push({
        json: newJson,
        binary: item.binary,
        pairedItem: item.pairedItem,
      });
    }

    return this.wrapOutput(results);
  }

  private setNestedValue(
    obj: Record<string, unknown>,
    path: string,
    value: unknown
  ): void {
    const keys = path.split('.');
    let current = obj;

    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      if (!(key in current) || typeof current[key] !== 'object') {
        current[key] = {};
      }
      current = current[key] as Record<string, unknown>;
    }

    current[keys[keys.length - 1]] = value;
  }
}
