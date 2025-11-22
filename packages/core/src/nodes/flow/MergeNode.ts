import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class MergeNode extends BaseNode {
  description: INodeType = {
    name: 'Merge',
    displayName: 'Merge',
    description: 'Merge data from multiple inputs',
    icon: 'merge',
    group: ['flow'],
    version: 1,
    defaults: {
      name: 'Merge',
      color: '#00bcd4',
    },
    inputs: [
      { type: 'main', displayName: 'Input 1' },
      { type: 'main', displayName: 'Input 2' },
    ],
    outputs: [{ type: 'main', displayName: 'Output' }],
    properties: [
      {
        name: 'mode',
        displayName: 'Mode',
        type: 'options',
        default: 'append',
        options: [
          {
            name: 'Append',
            value: 'append',
            description: 'Append items from both inputs',
          },
          {
            name: 'Merge By Index',
            value: 'mergeByIndex',
            description: 'Merge items by their index position',
          },
          {
            name: 'Merge By Key',
            value: 'mergeByKey',
            description: 'Merge items by a matching key field',
          },
          {
            name: 'Keep Key Matches',
            value: 'keepKeyMatches',
            description: 'Only keep items that exist in both inputs',
          },
          {
            name: 'Multiplex',
            value: 'multiplex',
            description: 'Create all combinations of items',
          },
          {
            name: 'Pass-through',
            value: 'passThrough',
            description: 'Pass all items through unchanged',
          },
          {
            name: 'Wait',
            value: 'wait',
            description: 'Wait for both inputs before proceeding',
          },
        ],
      },
      {
        name: 'mergeByField1',
        displayName: 'Property Input 1',
        type: 'string',
        default: 'id',
        displayOptions: {
          show: { mode: ['mergeByKey', 'keepKeyMatches'] },
        },
      },
      {
        name: 'mergeByField2',
        displayName: 'Property Input 2',
        type: 'string',
        default: 'id',
        displayOptions: {
          show: { mode: ['mergeByKey', 'keepKeyMatches'] },
        },
      },
      {
        name: 'overwrite',
        displayName: 'Overwrite',
        type: 'options',
        default: 'always',
        displayOptions: {
          show: { mode: ['mergeByIndex', 'mergeByKey'] },
        },
        options: [
          { name: 'Always', value: 'always' },
          { name: 'If Blank', value: 'ifBlank' },
          { name: 'If Filled', value: 'ifFilled' },
        ],
      },
    ],
  };

  async execute(
    inputs: INodeExecutionData[][],
    parameters: Record<string, unknown>,
    context: ContextManager
  ): Promise<INodeExecutionData[][]> {
    const mode = this.getParameter<string>(parameters, 'mode', 'append');
    const input1 = inputs[0] || [];
    const input2 = inputs[1] || [];

    let results: INodeExecutionData[] = [];

    switch (mode) {
      case 'append':
        results = [...input1, ...input2];
        break;

      case 'mergeByIndex':
        results = this.mergeByIndex(input1, input2, parameters);
        break;

      case 'mergeByKey':
        results = this.mergeByKey(input1, input2, parameters);
        break;

      case 'keepKeyMatches':
        results = this.keepKeyMatches(input1, input2, parameters);
        break;

      case 'multiplex':
        results = this.multiplex(input1, input2);
        break;

      case 'passThrough':
      case 'wait':
        results = [...input1, ...input2];
        break;

      default:
        results = [...input1, ...input2];
    }

    return [results];
  }

  private mergeByIndex(
    input1: INodeExecutionData[],
    input2: INodeExecutionData[],
    parameters: Record<string, unknown>
  ): INodeExecutionData[] {
    const overwrite = this.getParameter<string>(parameters, 'overwrite', 'always');
    const maxLength = Math.max(input1.length, input2.length);
    const results: INodeExecutionData[] = [];

    for (let i = 0; i < maxLength; i++) {
      const item1 = input1[i];
      const item2 = input2[i];

      if (!item1 && item2) {
        results.push(item2);
      } else if (item1 && !item2) {
        results.push(item1);
      } else if (item1 && item2) {
        const merged = this.mergeItems(item1, item2, overwrite);
        results.push(merged);
      }
    }

    return results;
  }

  private mergeByKey(
    input1: INodeExecutionData[],
    input2: INodeExecutionData[],
    parameters: Record<string, unknown>
  ): INodeExecutionData[] {
    const field1 = this.getParameter<string>(parameters, 'mergeByField1', 'id');
    const field2 = this.getParameter<string>(parameters, 'mergeByField2', 'id');
    const overwrite = this.getParameter<string>(parameters, 'overwrite', 'always');

    const map2 = new Map<unknown, INodeExecutionData>();
    for (const item of input2) {
      const key = item.json[field2];
      map2.set(key, item);
    }

    const results: INodeExecutionData[] = [];
    const usedKeys = new Set<unknown>();

    for (const item1 of input1) {
      const key = item1.json[field1];
      const item2 = map2.get(key);

      if (item2) {
        const merged = this.mergeItems(item1, item2, overwrite);
        results.push(merged);
        usedKeys.add(key);
      } else {
        results.push(item1);
      }
    }

    // Add remaining items from input2 that weren't matched
    for (const item2 of input2) {
      const key = item2.json[field2];
      if (!usedKeys.has(key)) {
        results.push(item2);
      }
    }

    return results;
  }

  private keepKeyMatches(
    input1: INodeExecutionData[],
    input2: INodeExecutionData[],
    parameters: Record<string, unknown>
  ): INodeExecutionData[] {
    const field1 = this.getParameter<string>(parameters, 'mergeByField1', 'id');
    const field2 = this.getParameter<string>(parameters, 'mergeByField2', 'id');

    const keys2 = new Set(input2.map((item) => item.json[field2]));
    return input1.filter((item) => keys2.has(item.json[field1]));
  }

  private multiplex(
    input1: INodeExecutionData[],
    input2: INodeExecutionData[]
  ): INodeExecutionData[] {
    const results: INodeExecutionData[] = [];

    for (const item1 of input1) {
      for (const item2 of input2) {
        results.push({
          json: { ...item1.json, ...item2.json },
        });
      }
    }

    return results;
  }

  private mergeItems(
    item1: INodeExecutionData,
    item2: INodeExecutionData,
    overwrite: string
  ): INodeExecutionData {
    const merged: Record<string, unknown> = { ...item1.json };

    for (const [key, value] of Object.entries(item2.json)) {
      const existingValue = merged[key];

      switch (overwrite) {
        case 'always':
          merged[key] = value;
          break;
        case 'ifBlank':
          if (existingValue === undefined || existingValue === null || existingValue === '') {
            merged[key] = value;
          }
          break;
        case 'ifFilled':
          if (value !== undefined && value !== null && value !== '') {
            merged[key] = value;
          }
          break;
      }
    }

    return { json: merged };
  }
}
