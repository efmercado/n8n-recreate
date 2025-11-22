import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class FilterNode extends BaseNode {
  description: INodeType = {
    name: 'Filter',
    displayName: 'Filter',
    description: 'Filter items based on conditions',
    icon: 'filter',
    group: ['transform'],
    version: 1,
    defaults: {
      name: 'Filter',
      color: '#229944',
    },
    inputs: [{ type: 'main' }],
    outputs: [
      { type: 'main', displayName: 'Kept' },
      { type: 'main', displayName: 'Discarded' },
    ],
    properties: [
      {
        name: 'conditions',
        displayName: 'Conditions',
        type: 'filter',
        default: {},
      },
      {
        name: 'combineConditions',
        displayName: 'Combine',
        type: 'options',
        default: 'all',
        options: [
          { name: 'AND', value: 'all' },
          { name: 'OR', value: 'any' },
        ],
      },
      {
        name: 'field',
        displayName: 'Field',
        type: 'string',
        default: '',
        description: 'Field to filter on',
      },
      {
        name: 'operation',
        displayName: 'Operation',
        type: 'options',
        default: 'isNotEmpty',
        options: [
          { name: 'Is Not Empty', value: 'isNotEmpty' },
          { name: 'Is Empty', value: 'isEmpty' },
          { name: 'Equals', value: 'equals' },
          { name: 'Not Equals', value: 'notEquals' },
          { name: 'Contains', value: 'contains' },
          { name: 'Greater Than', value: 'greaterThan' },
          { name: 'Less Than', value: 'lessThan' },
          { name: 'Regex', value: 'regex' },
        ],
      },
      {
        name: 'value',
        displayName: 'Value',
        type: 'string',
        default: '',
        displayOptions: {
          hide: { operation: ['isEmpty', 'isNotEmpty'] },
        },
      },
    ],
  };

  async execute(
    inputs: INodeExecutionData[][],
    parameters: Record<string, unknown>,
    context: ContextManager
  ): Promise<INodeExecutionData[][]> {
    const inputData = this.getInputData(inputs);
    const field = this.getParameter<string>(parameters, 'field', '');
    const operation = this.getParameter<string>(parameters, 'operation', 'isNotEmpty');
    const compareValue = this.getParameter<string>(parameters, 'value', '');

    const kept: INodeExecutionData[] = [];
    const discarded: INodeExecutionData[] = [];

    for (const item of inputData) {
      const fieldValue = field ? this.getNestedValue(item.json, field) : item.json;
      const matches = this.evaluateCondition(fieldValue, operation, compareValue);

      if (matches) {
        kept.push(item);
      } else {
        discarded.push(item);
      }
    }

    return [kept, discarded];
  }

  private getNestedValue(obj: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce((current: unknown, key) => {
      if (current && typeof current === 'object') {
        return (current as Record<string, unknown>)[key];
      }
      return undefined;
    }, obj);
  }

  private evaluateCondition(
    value: unknown,
    operation: string,
    compareValue: string
  ): boolean {
    switch (operation) {
      case 'isEmpty':
        return this.isEmpty(value);
      case 'isNotEmpty':
        return !this.isEmpty(value);
      case 'equals':
        return String(value) === compareValue;
      case 'notEquals':
        return String(value) !== compareValue;
      case 'contains':
        return String(value).includes(compareValue);
      case 'greaterThan':
        return Number(value) > Number(compareValue);
      case 'lessThan':
        return Number(value) < Number(compareValue);
      case 'regex':
        try {
          return new RegExp(compareValue).test(String(value));
        } catch {
          return false;
        }
      default:
        return true;
    }
  }

  private isEmpty(value: unknown): boolean {
    if (value === undefined || value === null) return true;
    if (typeof value === 'string') return value.trim() === '';
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'object') return Object.keys(value).length === 0;
    return false;
  }
}
