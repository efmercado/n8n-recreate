import { memo } from 'react';
import { Handle, Position, type NodeProps } from 'reactflow';
import { Play, Webhook, Clock, Code, Filter, GitBranch, Merge, Globe } from 'lucide-react';

const iconMap: Record<string, React.ComponentType<{ size?: number }>> = {
  ManualTrigger: Play,
  WebhookTrigger: Webhook,
  ScheduleTrigger: Clock,
  HttpRequest: Globe,
  Code: Code,
  Set: Code,
  If: GitBranch,
  Switch: GitBranch,
  Merge: Merge,
  Filter: Filter,
  Sort: Filter,
  Limit: Filter,
  Aggregate: Filter,
  SplitInBatches: Filter,
};

interface WorkflowNodeData {
  label: string;
  type: string;
  parameters?: Record<string, unknown>;
}

function WorkflowNode({ data, selected }: NodeProps<WorkflowNodeData>) {
  const Icon = iconMap[data.type] || Code;
  const isTrigger = data.type.includes('Trigger');

  return (
    <div
      className={`workflow-node ${selected ? 'selected' : ''} ${isTrigger ? 'trigger' : ''}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="input-0"
        className="!bg-primary-500"
        style={{ display: isTrigger ? 'none' : 'block' }}
      />

      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${isTrigger ? 'bg-green-600' : 'bg-primary-600'}`}>
          <Icon size={20} />
        </div>
        <div>
          <div className="font-medium text-sm">{data.label}</div>
          <div className="text-xs text-gray-400">{data.type}</div>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        id="output-0"
        className="!bg-primary-500"
      />
    </div>
  );
}

export default memo(WorkflowNode);
