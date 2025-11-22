import { useState } from 'react';
import { X, Search, Play, Clock, Webhook, Code, Globe, GitBranch, Filter } from 'lucide-react';

interface NodeType {
  name: string;
  displayName: string;
  description: string;
  icon: string;
  group: string[];
  defaults: { name: string };
}

interface NodePanelProps {
  nodes: NodeType[];
  onSelect: (node: NodeType) => void;
  onClose: () => void;
}

const groupIcons: Record<string, React.ComponentType<{ size?: number }>> = {
  trigger: Play,
  transform: Code,
  flow: GitBranch,
  output: Globe,
};

const groups = [
  { id: 'trigger', label: 'Triggers' },
  { id: 'transform', label: 'Transform' },
  { id: 'flow', label: 'Flow Control' },
  { id: 'output', label: 'Output' },
];

export default function NodePanel({ nodes, onSelect, onClose }: NodePanelProps) {
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);

  const filteredNodes = nodes.filter((node) => {
    const matchesSearch =
      !search ||
      node.displayName.toLowerCase().includes(search.toLowerCase()) ||
      node.description.toLowerCase().includes(search.toLowerCase());

    const matchesGroup = !selectedGroup || node.group.includes(selectedGroup);

    return matchesSearch && matchesGroup;
  });

  const groupedNodes = groups.reduce(
    (acc, group) => {
      acc[group.id] = filteredNodes.filter((node) => node.group.includes(group.id));
      return acc;
    },
    {} as Record<string, NodeType[]>
  );

  return (
    <div className="absolute right-0 top-0 h-full w-80 bg-dark-card border-l border-dark-border shadow-xl z-10">
      <div className="flex items-center justify-between p-4 border-b border-dark-border">
        <h2 className="font-semibold">Add Node</h2>
        <button onClick={onClose} className="p-1 hover:bg-dark-border rounded transition-colors">
          <X size={20} />
        </button>
      </div>

      <div className="p-4">
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            type="text"
            placeholder="Search nodes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500 transition-colors text-sm"
            autoFocus
          />
        </div>

        <div className="flex gap-2 mb-4 flex-wrap">
          <button
            onClick={() => setSelectedGroup(null)}
            className={`px-3 py-1 rounded-full text-sm transition-colors ${
              !selectedGroup ? 'bg-primary-600 text-white' : 'bg-dark-border hover:bg-dark-bg'
            }`}
          >
            All
          </button>
          {groups.map((group) => (
            <button
              key={group.id}
              onClick={() => setSelectedGroup(selectedGroup === group.id ? null : group.id)}
              className={`px-3 py-1 rounded-full text-sm transition-colors ${
                selectedGroup === group.id
                  ? 'bg-primary-600 text-white'
                  : 'bg-dark-border hover:bg-dark-bg'
              }`}
            >
              {group.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-y-auto h-[calc(100%-180px)] px-4 pb-4">
        {groups.map((group) => {
          const groupNodes = groupedNodes[group.id];
          if (groupNodes.length === 0) return null;

          const GroupIcon = groupIcons[group.id] || Code;

          return (
            <div key={group.id} className="mb-6">
              <div className="flex items-center gap-2 mb-3 text-gray-400">
                <GroupIcon size={16} />
                <span className="text-sm font-medium">{group.label}</span>
              </div>
              <div className="space-y-2">
                {groupNodes.map((node) => (
                  <button
                    key={node.name}
                    onClick={() => onSelect(node)}
                    className="w-full p-3 bg-dark-bg border border-dark-border rounded-lg hover:border-primary-500 transition-colors text-left"
                  >
                    <div className="font-medium text-sm">{node.displayName}</div>
                    <div className="text-xs text-gray-400 mt-1 line-clamp-2">
                      {node.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          );
        })}

        {filteredNodes.length === 0 && (
          <div className="text-center py-8 text-gray-400">No nodes found</div>
        )}
      </div>
    </div>
  );
}
