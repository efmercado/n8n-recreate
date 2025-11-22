import type { IWorkflow, IWorkflowNode, IWorkflowConnection } from '../types/workflow.js';

export interface IValidationResult {
  valid: boolean;
  errors: IValidationError[];
  warnings: IValidationWarning[];
}

export interface IValidationError {
  type: 'error';
  message: string;
  nodeId?: string;
  property?: string;
}

export interface IValidationWarning {
  type: 'warning';
  message: string;
  nodeId?: string;
  property?: string;
}

export function validateWorkflow(workflow: Partial<IWorkflow>): IValidationResult {
  const errors: IValidationError[] = [];
  const warnings: IValidationWarning[] = [];

  // Check for required fields
  if (!workflow.name?.trim()) {
    errors.push({
      type: 'error',
      message: 'Workflow name is required',
    });
  }

  if (!workflow.nodes || workflow.nodes.length === 0) {
    errors.push({
      type: 'error',
      message: 'Workflow must have at least one node',
    });
  }

  // Validate nodes
  if (workflow.nodes) {
    const nodeIds = new Set<string>();
    const triggerNodes: IWorkflowNode[] = [];

    for (const node of workflow.nodes) {
      // Check for duplicate IDs
      if (nodeIds.has(node.id)) {
        errors.push({
          type: 'error',
          message: `Duplicate node ID: ${node.id}`,
          nodeId: node.id,
        });
      }
      nodeIds.add(node.id);

      // Check for required node properties
      if (!node.type) {
        errors.push({
          type: 'error',
          message: 'Node type is required',
          nodeId: node.id,
        });
      }

      if (!node.name?.trim()) {
        errors.push({
          type: 'error',
          message: 'Node name is required',
          nodeId: node.id,
        });
      }

      // Track trigger nodes
      if (node.type.includes('Trigger') || node.type === 'Webhook' || node.type === 'Schedule') {
        triggerNodes.push(node);
      }
    }

    // Check for trigger nodes
    if (triggerNodes.length === 0 && workflow.active) {
      warnings.push({
        type: 'warning',
        message: 'Active workflows should have at least one trigger node',
      });
    }
  }

  // Validate connections
  if (workflow.connections && workflow.nodes) {
    const nodeIds = new Set(workflow.nodes.map((n) => n.id));

    for (const connection of workflow.connections) {
      if (!nodeIds.has(connection.sourceNodeId)) {
        errors.push({
          type: 'error',
          message: `Connection references non-existent source node: ${connection.sourceNodeId}`,
        });
      }

      if (!nodeIds.has(connection.targetNodeId)) {
        errors.push({
          type: 'error',
          message: `Connection references non-existent target node: ${connection.targetNodeId}`,
        });
      }

      if (connection.sourceNodeId === connection.targetNodeId) {
        errors.push({
          type: 'error',
          message: 'Node cannot connect to itself',
          nodeId: connection.sourceNodeId,
        });
      }
    }

    // Check for cycles (basic check)
    const hasCycle = detectCycle(workflow.nodes, workflow.connections);
    if (hasCycle) {
      warnings.push({
        type: 'warning',
        message: 'Workflow contains circular connections which may cause infinite loops',
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

function detectCycle(nodes: IWorkflowNode[], connections: IWorkflowConnection[]): boolean {
  const adjacencyList = new Map<string, string[]>();

  for (const node of nodes) {
    adjacencyList.set(node.id, []);
  }

  for (const connection of connections) {
    const neighbors = adjacencyList.get(connection.sourceNodeId);
    if (neighbors) {
      neighbors.push(connection.targetNodeId);
    }
  }

  const visited = new Set<string>();
  const recursionStack = new Set<string>();

  function dfs(nodeId: string): boolean {
    visited.add(nodeId);
    recursionStack.add(nodeId);

    const neighbors = adjacencyList.get(nodeId) || [];
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        if (dfs(neighbor)) {
          return true;
        }
      } else if (recursionStack.has(neighbor)) {
        return true;
      }
    }

    recursionStack.delete(nodeId);
    return false;
  }

  for (const node of nodes) {
    if (!visited.has(node.id)) {
      if (dfs(node.id)) {
        return true;
      }
    }
  }

  return false;
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function validatePassword(password: string): IValidationResult {
  const errors: IValidationError[] = [];
  const warnings: IValidationWarning[] = [];

  if (password.length < 8) {
    errors.push({
      type: 'error',
      message: 'Password must be at least 8 characters long',
    });
  }

  if (!/[A-Z]/.test(password)) {
    warnings.push({
      type: 'warning',
      message: 'Password should contain at least one uppercase letter',
    });
  }

  if (!/[a-z]/.test(password)) {
    warnings.push({
      type: 'warning',
      message: 'Password should contain at least one lowercase letter',
    });
  }

  if (!/[0-9]/.test(password)) {
    warnings.push({
      type: 'warning',
      message: 'Password should contain at least one number',
    });
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    warnings.push({
      type: 'warning',
      message: 'Password should contain at least one special character',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function validateNodeName(name: string): boolean {
  // Node names should be alphanumeric with spaces, underscores, and hyphens
  const nameRegex = /^[a-zA-Z0-9\s_-]+$/;
  return name.length > 0 && name.length <= 100 && nameRegex.test(name);
}

export function sanitizeString(input: string): string {
  return input
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 10000);
}
