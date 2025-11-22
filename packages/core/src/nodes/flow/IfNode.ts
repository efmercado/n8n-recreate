import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class IfNode extends BaseNode {
  description: INodeType = {
    name: 'If',
    displayName: 'IF',
    description: 'Route items based on conditions',
    icon: 'split',
    group: ['flow'],
    version: 1,
    defaults: {
      name: 'IF',
      color: '#61c0bf',
    },
    inputs: [{ type: 'main' }],
    outputs: [
      { type: 'main', displayName: 'True' },
      { type: 'main', displayName: 'False' },
    ],
    properties: [
      {
        name: 'conditions',
        displayName: 'Conditions',
        type: 'fixedCollection',
        default: {},
        typeOptions: {
          multipleValues: true,
        },
      },
      {
        name: 'combineConditions',
        displayName: 'Combine Conditions',
        type: 'options',
        default: 'all',
        options: [
          { name: 'AND (All conditions must match)', value: 'all' },
          { name: 'OR (Any condition can match)', value: 'any' },
        ],
      },
      {
        name: 'value1',
        displayName: 'Value 1',
        type: 'string',
        default: '',
        description: 'First value to compare',
      },
      {
        name: 'operation',
        displayName: 'Operation',
        type: 'options',
        default: 'equals',
        options: [
          { name: 'Equals', value: 'equals' },
          { name: 'Not Equals', value: 'notEquals' },
          { name: 'Greater Than', value: 'greaterThan' },
          { name: 'Less Than', value: 'lessThan' },
          { name: 'Greater Than or Equal', value: 'greaterThanOrEqual' },
          { name: 'Less Than or Equal', value: 'lessThanOrEqual' },
          { name: 'Contains', value: 'contains' },
          { name: 'Not Contains', value: 'notContains' },
          { name: 'Starts With', value: 'startsWith' },
          { name: 'Ends With', value: 'endsWith' },
          { name: 'Is Empty', value: 'isEmpty' },
          { name: 'Is Not Empty', value: 'isNotEmpty' },
          { name: 'Regex Match', value: 'regex' },
        ],
      },
      {
        name: 'value2',
        displayName: 'Value 2',
        type: 'string',
        default: '',
        description: 'Second value to compare',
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
    const trueItems: INodeExecutionData[] = [];
    const falseItems: INodeExecutionData[] = [];

    const value1 = this.getParameter<string>(parameters, 'value1', '');
    const operation = this.getParameter<string>(parameters, 'operation', 'equals');
    const value2 = this.getParameter<string>(parameters, 'value2', '');

    for (const item of inputData) {
      // Resolve values from item context
      const resolvedValue1 = this.resolveValue(value1, item.json);
      const resolvedValue2 = this.resolveValue(value2, item.json);

      const conditionMet = this.evaluateCondition(
        resolvedValue1,
        operation,
        resolvedValue2
      );

      if (conditionMet) {
        trueItems.push(item);
      } else {
        falseItems.push(item);
      }
    }

    return [trueItems, falseItems];
  }

  private resolveValue(value: string, context: Record<string, unknown>): unknown {
    if (!value) return value;

    // Check for expression syntax
    if (value.startsWith('{{') && value.endsWith('}}')) {
      const path = value.slice(2, -2).trim();
      return this.getNestedValue(context, path);
    }

    return value;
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
    value1: unknown,
    operation: string,
    value2: unknown
  ): boolean {
    switch (operation) {
      case 'equals':
        return value1 === value2 || String(value1) === String(value2);
      case 'notEquals':
        return value1 !== value2 && String(value1) !== String(value2);
      case 'greaterThan':
        return Number(value1) > Number(value2);
      case 'lessThan':
        return Number(value1) < Number(value2);
      case 'greaterThanOrEqual':
        return Number(value1) >= Number(value2);
      case 'lessThanOrEqual':
        return Number(value1) <= Number(value2);
      case 'contains':
        return String(value1).includes(String(value2));
      case 'notContains':
        return !String(value1).includes(String(value2));
      case 'startsWith':
        return String(value1).startsWith(String(value2));
      case 'endsWith':
        return String(value1).endsWith(String(value2));
      case 'isEmpty':
        return this.isEmpty(value1);
      case 'isNotEmpty':
        return !this.isEmpty(value1);
      case 'regex':
        try {
          const regex = new RegExp(String(value2));
          return regex.test(String(value1));
        } catch {
          return false;
        }
      default:
        return false;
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
