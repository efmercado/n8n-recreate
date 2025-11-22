import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class SplitInBatchesNode extends BaseNode {
  description: INodeType = {
    name: 'SplitInBatches',
    displayName: 'Split In Batches',
    description: 'Split items into batches for processing',
    icon: 'layers',
    group: ['flow'],
    version: 1,
    defaults: {
      name: 'Split In Batches',
      color: '#007755',
    },
    inputs: [{ type: 'main' }],
    outputs: [
      { type: 'main', displayName: 'Loop' },
      { type: 'main', displayName: 'Done' },
    ],
    properties: [
      {
        name: 'batchSize',
        displayName: 'Batch Size',
        type: 'number',
        default: 10,
        description: 'Number of items in each batch',
        typeOptions: {
          minValue: 1,
        },
      },
      {
        name: 'options',
        displayName: 'Options',
        type: 'collection',
        default: {},
      },
    ],
  };

  async execute(
    inputs: INodeExecutionData[][],
    parameters: Record<string, unknown>,
    context: ContextManager
  ): Promise<INodeExecutionData[][]> {
    const batchSize = this.getParameter<number>(parameters, 'batchSize', 10);
    const inputData = this.getInputData(inputs);

    // Get current batch index from context
    const batchContext = context.getExecutionData('splitInBatches') as
      | { index: number; items: INodeExecutionData[] }
      | undefined;

    const items = batchContext?.items || inputData;
    const currentIndex = batchContext?.index || 0;

    // Calculate batch
    const startIndex = currentIndex * batchSize;
    const endIndex = Math.min(startIndex + batchSize, items.length);
    const batch = items.slice(startIndex, endIndex);

    // Check if there are more batches
    const hasMoreBatches = endIndex < items.length;

    if (hasMoreBatches) {
      // Store context for next iteration
      context.setExecutionData('splitInBatches', {
        index: currentIndex + 1,
        items,
      });

      // Add batch metadata
      const batchWithMeta = batch.map((item, i) => ({
        ...item,
        json: {
          ...item.json,
          _batch: {
            index: currentIndex,
            itemIndex: startIndex + i,
            totalItems: items.length,
            batchSize,
            isLastBatch: false,
          },
        },
      }));

      return [batchWithMeta, []];
    } else {
      // Clear context
      context.setExecutionData('splitInBatches', null);

      // Add final batch metadata
      const batchWithMeta = batch.map((item, i) => ({
        ...item,
        json: {
          ...item.json,
          _batch: {
            index: currentIndex,
            itemIndex: startIndex + i,
            totalItems: items.length,
            batchSize,
            isLastBatch: true,
          },
        },
      }));

      return [[], batchWithMeta];
    }
  }
}
