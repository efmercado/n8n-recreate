import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class AggregateNode extends BaseNode {
  description: INodeType = {
    name: 'Aggregate',
    displayName: 'Aggregate',
    description: 'Aggregate items into a single item',
    icon: 'compress',
    group: ['transform'],
    version: 1,
    defaults: {
      name: 'Aggregate',
      color: '#673ab7',
    },
    inputs: [{ type: 'main' }],
    outputs: [{ type: 'main', displayName: 'Output' }],
    properties: [
      {
        name: 'aggregate',
        displayName: 'Aggregate',
        type: 'options',
        default: 'aggregateAllItemData',
        options: [
          {
            name: 'All Item Data (Into a Single List)',
            value: 'aggregateAllItemData',
          },
          {
            name: 'Individual Fields (Into Separate Lists)',
            value: 'aggregateIndividualFields',
          },
        ],
      },
      {
        name: 'destinationFieldName',
        displayName: 'Destination Field Name',
        type: 'string',
        default: 'data',
        displayOptions: {
          show: { aggregate: ['aggregateAllItemData'] },
        },
      },
      {
        name: 'fieldsToAggregate',
        displayName: 'Fields to Aggregate',
        type: 'fixedCollection',
        default: {},
        displayOptions: {
          show: { aggregate: ['aggregateIndividualFields'] },
        },
        typeOptions: {
          multipleValues: true,
        },
      },
      {
        name: 'include',
        displayName: 'Include',
        type: 'options',
        default: 'allFields',
        displayOptions: {
          show: { aggregate: ['aggregateAllItemData'] },
        },
        options: [
          { name: 'All Fields', value: 'allFields' },
          { name: 'Specified Fields', value: 'specifiedFields' },
          { name: 'All Fields Except', value: 'allFieldsExcept' },
        ],
      },
      {
        name: 'includeFields',
        displayName: 'Fields to Include',
        type: 'string',
        default: '',
        displayOptions: {
          show: {
            aggregate: ['aggregateAllItemData'],
            include: ['specifiedFields'],
          },
        },
      },
      {
        name: 'excludeFields',
        displayName: 'Fields to Exclude',
        type: 'string',
        default: '',
        displayOptions: {
          show: {
            aggregate: ['aggregateAllItemData'],
            include: ['allFieldsExcept'],
          },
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
    const aggregate = this.getParameter<string>(parameters, 'aggregate', 'aggregateAllItemData');

    if (aggregate === 'aggregateAllItemData') {
      return this.aggregateAllData(inputData, parameters);
    } else {
      return this.aggregateIndividualFields(inputData, parameters);
    }
  }

  private aggregateAllData(
    inputData: INodeExecutionData[],
    parameters: Record<string, unknown>
  ): INodeExecutionData[][] {
    const destinationField = this.getParameter<string>(parameters, 'destinationFieldName', 'data');
    const include = this.getParameter<string>(parameters, 'include', 'allFields');
    const includeFields = this.getParameter<string>(parameters, 'includeFields', '')
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean);
    const excludeFields = this.getParameter<string>(parameters, 'excludeFields', '')
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean);

    const aggregatedData = inputData.map((item) => {
      const json = item.json;

      if (include === 'specifiedFields' && includeFields.length > 0) {
        const filtered: Record<string, unknown> = {};
        for (const field of includeFields) {
          if (field in json) {
            filtered[field] = json[field];
          }
        }
        return filtered;
      }

      if (include === 'allFieldsExcept' && excludeFields.length > 0) {
        const filtered: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(json)) {
          if (!excludeFields.includes(key)) {
            filtered[key] = value;
          }
        }
        return filtered;
      }

      return json;
    });

    return [[{ json: { [destinationField]: aggregatedData } }]];
  }

  private aggregateIndividualFields(
    inputData: INodeExecutionData[],
    parameters: Record<string, unknown>
  ): INodeExecutionData[][] {
    const fieldsToAggregate = this.getParameter<{
      fieldToAggregate?: Array<{ fieldToAggregate: string; renameField?: string }>;
    }>(parameters, 'fieldsToAggregate', {});

    const result: Record<string, unknown[]> = {};

    if (fieldsToAggregate.fieldToAggregate) {
      for (const fieldConfig of fieldsToAggregate.fieldToAggregate) {
        const sourceField = fieldConfig.fieldToAggregate;
        const destField = fieldConfig.renameField || sourceField;

        result[destField] = inputData.map((item) => item.json[sourceField]);
      }
    } else {
      // Aggregate all fields if none specified
      for (const item of inputData) {
        for (const [key, value] of Object.entries(item.json)) {
          if (!result[key]) {
            result[key] = [];
          }
          result[key].push(value);
        }
      }
    }

    return [[{ json: result }]];
  }
}
