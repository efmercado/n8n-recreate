import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import type { ContextManager } from '../engine/ContextManager.js';

export abstract class BaseNode {
  abstract description: INodeType;

  abstract execute(
    inputs: INodeExecutionData[][],
    parameters: Record<string, unknown>,
    context: ContextManager
  ): Promise<INodeExecutionData[][]>;

  protected getInputData(inputs: INodeExecutionData[][]): INodeExecutionData[] {
    return inputs[0] || [];
  }

  protected wrapOutput(data: INodeExecutionData[]): INodeExecutionData[][] {
    return [data];
  }

  protected createExecutionData(json: Record<string, unknown>): INodeExecutionData {
    return { json };
  }

  protected createManyExecutionData(items: Record<string, unknown>[]): INodeExecutionData[] {
    return items.map((json) => ({ json }));
  }

  protected getParameter<T>(
    parameters: Record<string, unknown>,
    name: string,
    defaultValue?: T
  ): T {
    const value = parameters[name];
    return (value !== undefined ? value : defaultValue) as T;
  }

  protected async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
