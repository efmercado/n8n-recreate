import { create } from 'zustand';
import type { Node, Edge } from 'reactflow';

interface WorkflowState {
  id: string | null;
  name: string;
  description: string;
  active: boolean;
  nodes: Node[];
  edges: Edge[];
  selectedNodeId: string | null;
  isDirty: boolean;

  setWorkflow: (workflow: {
    id: string;
    name: string;
    description?: string;
    active: boolean;
    nodes: unknown[];
    connections: unknown[];
  }) => void;
  setNodes: (nodes: Node[]) => void;
  setEdges: (edges: Edge[]) => void;
  addNode: (node: Node) => void;
  updateNode: (nodeId: string, data: Partial<Node>) => void;
  removeNode: (nodeId: string) => void;
  selectNode: (nodeId: string | null) => void;
  setDirty: (dirty: boolean) => void;
  reset: () => void;
}

const initialState = {
  id: null,
  name: 'Untitled Workflow',
  description: '',
  active: false,
  nodes: [],
  edges: [],
  selectedNodeId: null,
  isDirty: false,
};

export const useWorkflowStore = create<WorkflowState>((set) => ({
  ...initialState,

  setWorkflow: (workflow) => {
    const nodes: Node[] = (workflow.nodes as any[]).map((node) => ({
      id: node.id,
      type: 'workflowNode',
      position: node.position,
      data: {
        label: node.name,
        type: node.type,
        parameters: node.parameters,
        credentials: node.credentials,
      },
    }));

    const edges: Edge[] = (workflow.connections as any[]).map((conn, index) => ({
      id: `e${index}`,
      source: conn.sourceNodeId,
      target: conn.targetNodeId,
      sourceHandle: `output-${conn.sourceOutputIndex}`,
      targetHandle: `input-${conn.targetInputIndex}`,
    }));

    set({
      id: workflow.id,
      name: workflow.name,
      description: workflow.description || '',
      active: workflow.active,
      nodes,
      edges,
      isDirty: false,
    });
  },

  setNodes: (nodes) => set({ nodes, isDirty: true }),
  setEdges: (edges) => set({ edges, isDirty: true }),

  addNode: (node) =>
    set((state) => ({
      nodes: [...state.nodes, node],
      isDirty: true,
    })),

  updateNode: (nodeId, data) =>
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId ? { ...node, ...data } : node
      ),
      isDirty: true,
    })),

  removeNode: (nodeId) =>
    set((state) => ({
      nodes: state.nodes.filter((node) => node.id !== nodeId),
      edges: state.edges.filter(
        (edge) => edge.source !== nodeId && edge.target !== nodeId
      ),
      selectedNodeId: state.selectedNodeId === nodeId ? null : state.selectedNodeId,
      isDirty: true,
    })),

  selectNode: (nodeId) => set({ selectedNodeId: nodeId }),
  setDirty: (isDirty) => set({ isDirty }),
  reset: () => set(initialState),
}));
