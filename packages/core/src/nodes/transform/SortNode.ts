import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class SortNode extends BaseNode {
  description: INodeType = {
    name: 'Sort',
    displayName: 'Sort',
    description: 'Sort items based on field values',
    icon: 'sort',
    group: ['transform'],
    version: 1,
    defaults: {
      name: 'Sort',
      color: '#ff5722',
    },
    inputs: [{ type: 'main' }],
    outputs: [{ type: 'main', displayName: 'Output' }],
    properties: [
      {
        name: 'sortFieldsUi',
        displayName: 'Sort Fields',
        type: 'fixedCollection',
        default: {},
        typeOptions: {
          multipleValues: true,
        },
      },
      {
        name: 'sortBy',
        displayName: 'Sort By',
        type: 'string',
        default: '',
        description: 'Field to sort by',
      },
      {
        name: 'sortOrder',
        displayName: 'Sort Order',
        type: 'options',
        default: 'ascending',
        options: [
          { name: 'Ascending', value: 'ascending' },
          { name: 'Descending', value: 'descending' },
        ],
      },
      {
        name: 'type',
        displayName: 'Type',
        type: 'options',
        default: 'auto',
        options: [
          { name: 'Auto', value: 'auto' },
          { name: 'String', value: 'string' },
          { name: 'Number', value: 'number' },
          { name: 'Date', value: 'date' },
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
    const sortBy = this.getParameter<string>(parameters, 'sortBy', '');
    const sortOrder = this.getParameter<string>(parameters, 'sortOrder', 'ascending');
    const sortType = this.getParameter<string>(parameters, 'type', 'auto');

    if (!sortBy) {
      return [inputData];
    }

    const sorted = [...inputData].sort((a, b) => {
      const valueA = this.getNestedValue(a.json, sortBy);
      const valueB = this.getNestedValue(b.json, sortBy);

      let comparison = 0;

      switch (sortType) {
        case 'number':
          comparison = Number(valueA) - Number(valueB);
          break;
        case 'date':
          comparison = new Date(valueA as string).getTime() - new Date(valueB as string).getTime();
          break;
        case 'string':
          comparison = String(valueA).localeCompare(String(valueB));
          break;
        case 'auto':
        default:
          comparison = this.autoCompare(valueA, valueB);
          break;
      }

      return sortOrder === 'descending' ? -comparison : comparison;
    });

    return [sorted];
  }

  private getNestedValue(obj: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce((current: unknown, key) => {
      if (current && typeof current === 'object') {
        return (current as Record<string, unknown>)[key];
      }
      return undefined;
    }, obj);
  }

  private autoCompare(a: unknown, b: unknown): number {
    if (typeof a === 'number' && typeof b === 'number') {
      return a - b;
    }

    if (a instanceof Date && b instanceof Date) {
      return a.getTime() - b.getTime();
    }

    // Try to parse as dates
    const dateA = new Date(a as string);
    const dateB = new Date(b as string);
    if (!isNaN(dateA.getTime()) && !isNaN(dateB.getTime())) {
      return dateA.getTime() - dateB.getTime();
    }

    // Try to parse as numbers
    const numA = Number(a);
    const numB = Number(b);
    if (!isNaN(numA) && !isNaN(numB)) {
      return numA - numB;
    }

    // Fall back to string comparison
    return String(a).localeCompare(String(b));
  }
}
