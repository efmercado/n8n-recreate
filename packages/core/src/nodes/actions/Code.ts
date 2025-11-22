import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class Code extends BaseNode {
  description: INodeType = {
    name: 'Code',
    displayName: 'Code',
    description: 'Execute custom JavaScript code',
    icon: 'code',
    group: ['transform'],
    version: 1,
    defaults: {
      name: 'Code',
      color: '#ff6d00',
    },
    inputs: [{ type: 'main' }],
    outputs: [{ type: 'main', displayName: 'Output' }],
    properties: [
      {
        name: 'mode',
        displayName: 'Mode',
        type: 'options',
        default: 'runOnceForAllItems',
        options: [
          {
            name: 'Run Once for All Items',
            value: 'runOnceForAllItems',
            description: 'Run the code once with access to all input items',
          },
          {
            name: 'Run Once for Each Item',
            value: 'runOnceForEachItem',
            description: 'Run the code for each input item separately',
          },
        ],
      },
      {
        name: 'jsCode',
        displayName: 'JavaScript Code',
        type: 'string',
        default: `// Available variables:
// - $input: The input data
// - $items: Array of all input items (in 'All Items' mode)
// - $item: Current item (in 'Each Item' mode)
// - $json: Current item's JSON data
// - $env: Environment variables
// - $execution: Execution info
// - $workflow: Workflow info

// Return data to pass to the next node
return $input;`,
        typeOptions: {
          rows: 15,
          editor: 'codeNodeEditor',
        },
      },
    ],
  };

  async execute(
    inputs: INodeExecutionData[][],
    parameters: Record<string, unknown>,
    context: ContextManager
  ): Promise<INodeExecutionData[][]> {
    const mode = this.getParameter<string>(parameters, 'mode', 'runOnceForAllItems');
    const jsCode = this.getParameter<string>(parameters, 'jsCode', 'return $input;');
    const inputData = this.getInputData(inputs);

    const globalContext = context.getGlobalContext();

    if (mode === 'runOnceForAllItems') {
      const sandboxContext = {
        $input: inputData.map((i) => i.json),
        $items: inputData,
        $json: inputData[0]?.json || {},
        $env: process.env,
        $execution: globalContext.execution,
        $workflow: globalContext.workflow,
        console: {
          log: (...args: unknown[]) => console.log('[Code Node]', ...args),
          error: (...args: unknown[]) => console.error('[Code Node]', ...args),
          warn: (...args: unknown[]) => console.warn('[Code Node]', ...args),
        },
      };

      const result = await this.runCode(jsCode, sandboxContext);
      return this.wrapOutput(this.normalizeOutput(result));
    } else {
      const results: INodeExecutionData[] = [];

      for (let i = 0; i < inputData.length; i++) {
        const item = inputData[i];
        const sandboxContext = {
          $input: item.json,
          $item: item,
          $json: item.json,
          $itemIndex: i,
          $env: process.env,
          $execution: globalContext.execution,
          $workflow: globalContext.workflow,
          console: {
            log: (...args: unknown[]) => console.log('[Code Node]', ...args),
            error: (...args: unknown[]) => console.error('[Code Node]', ...args),
            warn: (...args: unknown[]) => console.warn('[Code Node]', ...args),
          },
        };

        const result = await this.runCode(jsCode, sandboxContext);
        results.push(...this.normalizeOutput(result));
      }

      return this.wrapOutput(results);
    }
  }

  private async runCode(
    code: string,
    context: Record<string, unknown>
  ): Promise<unknown> {
    // Create a sandboxed function
    const contextKeys = Object.keys(context);
    const contextValues = Object.values(context);

    // Wrap the code in an async function
    const wrappedCode = `
      return (async function() {
        ${code}
      })();
    `;

    try {
      const fn = new Function(...contextKeys, wrappedCode);
      return await fn(...contextValues);
    } catch (error) {
      const err = error as Error;
      throw new Error(`Code execution failed: ${err.message}`);
    }
  }

  private normalizeOutput(result: unknown): INodeExecutionData[] {
    if (result === undefined || result === null) {
      return [{ json: {} }];
    }

    if (Array.isArray(result)) {
      return result.map((item) => {
        if (typeof item === 'object' && item !== null && 'json' in item) {
          return item as INodeExecutionData;
        }
        return { json: typeof item === 'object' ? item : { value: item } };
      });
    }

    if (typeof result === 'object') {
      if ('json' in result) {
        return [result as INodeExecutionData];
      }
      return [{ json: result as Record<string, unknown> }];
    }

    return [{ json: { value: result } }];
  }
}
