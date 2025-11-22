import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Node,
  type Edge,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Save, Play, Power, PowerOff, Plus, ArrowLeft, Settings } from 'lucide-react';
import { workflowsApi, nodesApi } from '../lib/api';
import { useWorkflowStore } from '../stores/workflowStore';
import WorkflowNode from '../components/WorkflowNode';
import NodePanel from '../components/NodePanel';
import NodeSettings from '../components/NodeSettings';
import toast from 'react-hot-toast';

const nodeTypes = {
  workflowNode: WorkflowNode,
};

export default function WorkflowEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showNodePanel, setShowNodePanel] = useState(false);
  const [showNodeSettings, setShowNodeSettings] = useState(false);

  const {
    name,
    active,
    isDirty,
    selectedNodeId,
    setWorkflow,
    setNodes: setStoreNodes,
    setEdges: setStoreEdges,
    selectNode,
    addNode,
    setDirty,
    reset,
  } = useWorkflowStore();

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  // Fetch workflow
  const { data: workflowData, isLoading } = useQuery({
    queryKey: ['workflow', id],
    queryFn: () => workflowsApi.get(id!),
    enabled: !!id,
  });

  // Fetch available nodes
  const { data: nodesData } = useQuery({
    queryKey: ['nodes'],
    queryFn: () => nodesApi.list(),
  });

  useEffect(() => {
    if (workflowData?.data?.data) {
      const wf = workflowData.data.data;
      setWorkflow(wf);

      const flowNodes: Node[] = (wf.nodes as any[]).map((node) => ({
        id: node.id,
        type: 'workflowNode',
        position: node.position,
        data: {
          label: node.name,
          type: node.type,
          parameters: node.parameters,
        },
      }));

      const flowEdges: Edge[] = (wf.connections as any[]).map((conn, i) => ({
        id: `e-${i}`,
        source: conn.sourceNodeId,
        target: conn.targetNodeId,
        sourceHandle: `output-${conn.sourceOutputIndex}`,
        targetHandle: `input-${conn.targetInputIndex}`,
      }));

      setNodes(flowNodes);
      setEdges(flowEdges);
      setDirty(false);
    }

    return () => reset();
  }, [workflowData]);

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: (data: { nodes: unknown[]; connections: unknown[] }) =>
      workflowsApi.update(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow', id] });
      setDirty(false);
      toast.success('Workflow saved');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error?.message || 'Failed to save');
    },
  });

  // Toggle active mutation
  const toggleActiveMutation = useMutation({
    mutationFn: () => (active ? workflowsApi.deactivate(id!) : workflowsApi.activate(id!)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow', id] });
      toast.success(active ? 'Workflow deactivated' : 'Workflow activated');
    },
  });

  // Execute mutation
  const executeMutation = useMutation({
    mutationFn: () => workflowsApi.execute(id!),
    onSuccess: (response) => {
      toast.success('Execution started');
      navigate(`/executions`);
    },
  });

  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((eds) => addEdge(params, eds));
      setDirty(true);
    },
    [setEdges, setDirty]
  );

  const handleNodesChange = useCallback(
    (changes: any) => {
      onNodesChange(changes);
      if (changes.some((c: any) => c.type === 'position' || c.type === 'remove')) {
        setDirty(true);
      }
    },
    [onNodesChange, setDirty]
  );

  const handleSave = () => {
    const workflowNodes = nodes.map((node) => ({
      id: node.id,
      type: node.data.type,
      name: node.data.label,
      position: node.position,
      parameters: node.data.parameters || {},
    }));

    const connections = edges.map((edge) => ({
      sourceNodeId: edge.source,
      targetNodeId: edge.target,
      sourceOutputIndex: parseInt(edge.sourceHandle?.replace('output-', '') || '0'),
      targetInputIndex: parseInt(edge.targetHandle?.replace('input-', '') || '0'),
    }));

    saveMutation.mutate({ nodes: workflowNodes, connections });
  };

  const handleAddNode = (nodeType: any) => {
    const newNode: Node = {
      id: `node-${Date.now()}`,
      type: 'workflowNode',
      position: { x: 250, y: 150 + nodes.length * 100 },
      data: {
        label: nodeType.defaults?.name || nodeType.displayName,
        type: nodeType.name,
        parameters: {},
      },
    };
    setNodes((nds) => [...nds, newNode]);
    setShowNodePanel(false);
    setDirty(true);
  };

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      selectNode(node.id);
      setShowNodeSettings(true);
    },
    [selectNode]
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <div className="h-16 bg-dark-card border-b border-dark-border flex items-center justify-between px-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/workflows')}
            className="p-2 hover:bg-dark-border rounded-lg transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="font-semibold">{name}</h1>
            <div className="flex items-center gap-2 text-sm">
              <span className={`w-2 h-2 rounded-full ${active ? 'bg-green-500' : 'bg-gray-500'}`} />
              <span className="text-gray-400">{active ? 'Active' : 'Inactive'}</span>
              {isDirty && <span className="text-yellow-500">• Unsaved changes</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowNodePanel(true)}
            className="flex items-center gap-2 px-4 py-2 bg-dark-border hover:bg-dark-bg rounded-lg transition-colors"
          >
            <Plus size={18} />
            Add Node
          </button>

          <button
            onClick={() => toggleActiveMutation.mutate()}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              active ? 'bg-green-600 hover:bg-green-700' : 'bg-dark-border hover:bg-dark-bg'
            }`}
          >
            {active ? <Power size={18} /> : <PowerOff size={18} />}
            {active ? 'Active' : 'Inactive'}
          </button>

          <button
            onClick={() => executeMutation.mutate()}
            disabled={executeMutation.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
          >
            <Play size={18} />
            Execute
          </button>

          <button
            onClick={handleSave}
            disabled={!isDirty || saveMutation.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors disabled:opacity-50"
          >
            <Save size={18} />
            {saveMutation.isPending ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={handleNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={handleNodeClick}
          nodeTypes={nodeTypes}
          fitView
          snapToGrid
          snapGrid={[15, 15]}
        >
          <Background gap={15} />
          <Controls />
          <MiniMap />
        </ReactFlow>

        {/* Node Panel */}
        {showNodePanel && (
          <NodePanel
            nodes={nodesData?.data?.data || []}
            onSelect={handleAddNode}
            onClose={() => setShowNodePanel(false)}
          />
        )}

        {/* Node Settings */}
        {showNodeSettings && selectedNodeId && (
          <NodeSettings
            node={nodes.find((n) => n.id === selectedNodeId)}
            nodeTypes={nodesData?.data?.data || []}
            onUpdate={(data) => {
              setNodes((nds) =>
                nds.map((n) =>
                  n.id === selectedNodeId ? { ...n, data: { ...n.data, ...data } } : n
                )
              );
              setDirty(true);
            }}
            onDelete={() => {
              setNodes((nds) => nds.filter((n) => n.id !== selectedNodeId));
              setEdges((eds) =>
                eds.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId)
              );
              setShowNodeSettings(false);
              selectNode(null);
              setDirty(true);
            }}
            onClose={() => {
              setShowNodeSettings(false);
              selectNode(null);
            }}
          />
        )}
      </div>
    </div>
  );
}
