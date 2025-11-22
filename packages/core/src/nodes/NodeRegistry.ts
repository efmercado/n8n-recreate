import type { INodeType } from '@flowforge/shared';
import type { BaseNode } from './BaseNode.js';

export class NodeRegistry {
  private nodes: Map<string, new () => BaseNode> = new Map();
  private nodeDescriptions: Map<string, INodeType> = new Map();

  register(nodeClass: new () => BaseNode): void {
    const instance = new nodeClass();
    const description = instance.description;
    this.nodes.set(description.name, nodeClass);
    this.nodeDescriptions.set(description.name, description);
  }

  registerMany(nodeClasses: Array<new () => BaseNode>): void {
    for (const nodeClass of nodeClasses) {
      this.register(nodeClass);
    }
  }

  unregister(nodeName: string): boolean {
    const existed = this.nodes.has(nodeName);
    this.nodes.delete(nodeName);
    this.nodeDescriptions.delete(nodeName);
    return existed;
  }

  getNodeInstance(nodeName: string): BaseNode | undefined {
    const NodeClass = this.nodes.get(nodeName);
    if (!NodeClass) return undefined;
    return new NodeClass();
  }

  getNodeDescription(nodeName: string): INodeType | undefined {
    return this.nodeDescriptions.get(nodeName);
  }

  getAllNodeDescriptions(): INodeType[] {
    return Array.from(this.nodeDescriptions.values());
  }

  getNodesByGroup(group: string): INodeType[] {
    return this.getAllNodeDescriptions().filter((node) =>
      node.group.includes(group as any)
    );
  }

  hasNode(nodeName: string): boolean {
    return this.nodes.has(nodeName);
  }

  getRegisteredNodeNames(): string[] {
    return Array.from(this.nodes.keys());
  }

  clear(): void {
    this.nodes.clear();
    this.nodeDescriptions.clear();
  }
}

// Singleton instance for global registry
export const globalNodeRegistry = new NodeRegistry();
