import { useState, useEffect } from 'react';
import { X, Trash2 } from 'lucide-react';
import type { Node } from 'reactflow';

interface NodeSettingsProps {
  node?: Node;
  nodeTypes: any[];
  onUpdate: (data: { label?: string; parameters?: Record<string, unknown> }) => void;
  onDelete: () => void;
  onClose: () => void;
}

export default function NodeSettings({
  node,
  nodeTypes,
  onUpdate,
  onDelete,
  onClose,
}: NodeSettingsProps) {
  const [label, setLabel] = useState(node?.data?.label || '');
  const [parameters, setParameters] = useState<Record<string, unknown>>(
    node?.data?.parameters || {}
  );

  const nodeType = nodeTypes.find((t) => t.name === node?.data?.type);

  useEffect(() => {
    if (node) {
      setLabel(node.data.label);
      setParameters(node.data.parameters || {});
    }
  }, [node]);

  const handleLabelChange = (newLabel: string) => {
    setLabel(newLabel);
    onUpdate({ label: newLabel });
  };

  const handleParameterChange = (name: string, value: unknown) => {
    const newParams = { ...parameters, [name]: value };
    setParameters(newParams);
    onUpdate({ parameters: newParams });
  };

  if (!node) return null;

  return (
    <div className="absolute right-0 top-0 h-full w-96 bg-dark-card border-l border-dark-border shadow-xl z-10 flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-dark-border">
        <h2 className="font-semibold">Node Settings</h2>
        <button onClick={onClose} className="p-1 hover:bg-dark-border rounded transition-colors">
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Name */}
        <div>
          <label className="block text-sm font-medium mb-2">Name</label>
          <input
            type="text"
            value={label}
            onChange={(e) => handleLabelChange(e.target.value)}
            className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500 transition-colors"
          />
        </div>

        {/* Node Type Info */}
        <div className="p-4 bg-dark-bg rounded-lg">
          <div className="font-medium">{nodeType?.displayName || node.data.type}</div>
          <div className="text-sm text-gray-400 mt-1">{nodeType?.description}</div>
        </div>

        {/* Parameters */}
        {nodeType?.properties && nodeType.properties.length > 0 && (
          <div>
            <h3 className="font-medium mb-4">Parameters</h3>
            <div className="space-y-4">
              {nodeType.properties.map((prop: any) => (
                <div key={prop.name}>
                  <label className="block text-sm font-medium mb-2">{prop.displayName}</label>
                  {prop.type === 'string' && (
                    <input
                      type={prop.typeOptions?.password ? 'password' : 'text'}
                      value={(parameters[prop.name] as string) || prop.default || ''}
                      onChange={(e) => handleParameterChange(prop.name, e.target.value)}
                      placeholder={prop.placeholder}
                      className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500 transition-colors"
                    />
                  )}
                  {prop.type === 'number' && (
                    <input
                      type="number"
                      value={(parameters[prop.name] as number) || prop.default || 0}
                      onChange={(e) => handleParameterChange(prop.name, Number(e.target.value))}
                      min={prop.typeOptions?.minValue}
                      max={prop.typeOptions?.maxValue}
                      className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500 transition-colors"
                    />
                  )}
                  {prop.type === 'boolean' && (
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={(parameters[prop.name] as boolean) ?? prop.default ?? false}
                        onChange={(e) => handleParameterChange(prop.name, e.target.checked)}
                        className="w-5 h-5 rounded border-dark-border bg-dark-bg focus:ring-primary-500"
                      />
                      <span className="text-sm text-gray-400">{prop.description}</span>
                    </label>
                  )}
                  {prop.type === 'options' && (
                    <select
                      value={(parameters[prop.name] as string) || prop.default || ''}
                      onChange={(e) => handleParameterChange(prop.name, e.target.value)}
                      className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500 transition-colors"
                    >
                      {prop.options?.map((option: any) => (
                        <option key={option.value} value={option.value}>
                          {option.name}
                        </option>
                      ))}
                    </select>
                  )}
                  {prop.type === 'json' && (
                    <textarea
                      value={
                        typeof parameters[prop.name] === 'string'
                          ? parameters[prop.name] as string
                          : JSON.stringify(parameters[prop.name] || prop.default || {}, null, 2)
                      }
                      onChange={(e) => {
                        try {
                          const parsed = JSON.parse(e.target.value);
                          handleParameterChange(prop.name, parsed);
                        } catch {
                          handleParameterChange(prop.name, e.target.value);
                        }
                      }}
                      rows={6}
                      className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500 transition-colors font-mono text-sm"
                    />
                  )}
                  {prop.description && prop.type !== 'boolean' && (
                    <p className="text-xs text-gray-500 mt-1">{prop.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-dark-border">
        <button
          onClick={onDelete}
          className="flex items-center justify-center gap-2 w-full px-4 py-2 text-red-400 bg-red-400/10 hover:bg-red-400/20 rounded-lg transition-colors"
        >
          <Trash2 size={18} />
          Delete Node
        </button>
      </div>
    </div>
  );
}
