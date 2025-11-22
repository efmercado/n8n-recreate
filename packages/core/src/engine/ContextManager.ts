export interface IGlobalContext {
  workflow: {
    id: string;
    name: string;
    active: boolean;
  };
  execution: {
    id: string;
    mode: string;
  };
  input: Record<string, unknown>;
  [key: string]: unknown;
}

export interface INodeContext {
  parameters: Record<string, unknown>;
  credentials?: Record<string, string>;
  [key: string]: unknown;
}

export class ContextManager {
  private globalContext: IGlobalContext;
  private nodeContexts: Map<string, INodeContext>;
  private executionData: Map<string, unknown>;

  constructor() {
    this.globalContext = {
      workflow: { id: '', name: '', active: false },
      execution: { id: '', mode: '' },
      input: {},
    };
    this.nodeContexts = new Map();
    this.executionData = new Map();
  }

  setGlobalContext(context: IGlobalContext): void {
    this.globalContext = { ...this.globalContext, ...context };
  }

  getGlobalContext(): IGlobalContext {
    return this.globalContext;
  }

  setNodeContext(nodeName: string, context: INodeContext): void {
    this.nodeContexts.set(nodeName, context);
  }

  getNodeContext(nodeName: string): INodeContext | undefined {
    return this.nodeContexts.get(nodeName);
  }

  setExecutionData(key: string, data: unknown): void {
    this.executionData.set(key, data);
  }

  getExecutionData(key: string): unknown {
    return this.executionData.get(key);
  }

  getFullContext(): Record<string, unknown> {
    const nodes: Record<string, INodeContext> = {};
    for (const [name, context] of this.nodeContexts) {
      nodes[name] = context;
    }

    const execData: Record<string, unknown> = {};
    for (const [key, data] of this.executionData) {
      execData[key] = data;
    }

    return {
      ...this.globalContext,
      $workflow: this.globalContext.workflow,
      $execution: this.globalContext.execution,
      $input: this.globalContext.input,
      $nodes: nodes,
      $data: execData,
      $env: process.env,
    };
  }

  clone(): ContextManager {
    const cloned = new ContextManager();
    cloned.globalContext = { ...this.globalContext };

    for (const [name, context] of this.nodeContexts) {
      cloned.nodeContexts.set(name, { ...context });
    }

    for (const [key, data] of this.executionData) {
      cloned.executionData.set(key, data);
    }

    return cloned;
  }

  clear(): void {
    this.nodeContexts.clear();
    this.executionData.clear();
  }
}
