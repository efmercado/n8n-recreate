import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, MoreVertical, Play, Copy, Trash2, Power, PowerOff } from 'lucide-react';
import { workflowsApi } from '../lib/api';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

export default function Workflows() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newWorkflowName, setNewWorkflowName] = useState('');
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['workflows', { search }],
    queryFn: () => workflowsApi.list({ search }),
  });

  const createMutation = useMutation({
    mutationFn: (name: string) => workflowsApi.create({ name }),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      setShowCreateModal(false);
      setNewWorkflowName('');
      navigate(`/workflows/${response.data.data.id}`);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error?.message || 'Failed to create workflow');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => workflowsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      toast.success('Workflow deleted');
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      active ? workflowsApi.deactivate(id) : workflowsApi.activate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => workflowsApi.duplicate(id),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      toast.success('Workflow duplicated');
      navigate(`/workflows/${response.data.data.id}`);
    },
  });

  const workflows = data?.data?.data || [];

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Workflows</h1>
          <p className="text-gray-400">Manage your automation workflows</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors"
        >
          <Plus size={20} />
          New Workflow
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
        <input
          type="text"
          placeholder="Search workflows..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-12 pr-4 py-3 bg-dark-card border border-dark-border rounded-lg focus:outline-none focus:border-primary-500 transition-colors"
        />
      </div>

      {/* Workflow List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary-500"></div>
        </div>
      ) : workflows.length === 0 ? (
        <div className="text-center py-12 bg-dark-card border border-dark-border rounded-xl">
          <p className="text-gray-400 mb-4">No workflows found</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="text-primary-500 hover:underline"
          >
            Create your first workflow
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {workflows.map((workflow: any) => (
            <div
              key={workflow.id}
              className="bg-dark-card border border-dark-border rounded-xl p-6 hover:border-primary-500 transition-colors"
            >
              <div className="flex items-center justify-between">
                <Link to={`/workflows/${workflow.id}`} className="flex-1">
                  <div className="flex items-center gap-4">
                    <div className={`w-3 h-3 rounded-full ${workflow.active ? 'bg-green-500' : 'bg-gray-500'}`} />
                    <div>
                      <h3 className="text-lg font-semibold">{workflow.name}</h3>
                      <p className="text-gray-400 text-sm">
                        Updated {formatDistanceToNow(new Date(workflow.updatedAt), { addSuffix: true })}
                        {workflow._count?.executions > 0 && ` • ${workflow._count.executions} executions`}
                      </p>
                    </div>
                  </div>
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleActiveMutation.mutate({ id: workflow.id, active: workflow.active })}
                    className={`p-2 rounded-lg transition-colors ${
                      workflow.active ? 'text-green-500 hover:bg-green-500/10' : 'text-gray-400 hover:bg-dark-border'
                    }`}
                    title={workflow.active ? 'Deactivate' : 'Activate'}
                  >
                    {workflow.active ? <Power size={20} /> : <PowerOff size={20} />}
                  </button>

                  <div className="relative">
                    <button
                      onClick={() => setMenuOpen(menuOpen === workflow.id ? null : workflow.id)}
                      className="p-2 rounded-lg hover:bg-dark-border transition-colors"
                    >
                      <MoreVertical size={20} />
                    </button>

                    {menuOpen === workflow.id && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(null)} />
                        <div className="absolute right-0 top-full mt-2 w-48 bg-dark-card border border-dark-border rounded-lg shadow-lg z-20 overflow-hidden">
                          <Link
                            to={`/workflows/${workflow.id}`}
                            className="flex items-center gap-3 px-4 py-3 hover:bg-dark-border transition-colors"
                          >
                            <Play size={18} />
                            Execute
                          </Link>
                          <button
                            onClick={() => {
                              duplicateMutation.mutate(workflow.id);
                              setMenuOpen(null);
                            }}
                            className="flex items-center gap-3 w-full px-4 py-3 hover:bg-dark-border transition-colors"
                          >
                            <Copy size={18} />
                            Duplicate
                          </button>
                          <button
                            onClick={() => {
                              if (confirm('Are you sure you want to delete this workflow?')) {
                                deleteMutation.mutate(workflow.id);
                              }
                              setMenuOpen(null);
                            }}
                            className="flex items-center gap-3 w-full px-4 py-3 text-red-400 hover:bg-dark-border transition-colors"
                          >
                            <Trash2 size={18} />
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-card border border-dark-border rounded-xl p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Create New Workflow</h2>
            <input
              type="text"
              placeholder="Workflow name"
              value={newWorkflowName}
              onChange={(e) => setNewWorkflowName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newWorkflowName.trim()) {
                  createMutation.mutate(newWorkflowName.trim());
                }
              }}
              className="w-full px-4 py-3 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500 transition-colors mb-4"
              autoFocus
            />
            <div className="flex gap-4">
              <button
                onClick={() => setShowCreateModal(false)}
                className="flex-1 px-4 py-2 bg-dark-border hover:bg-dark-bg rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => newWorkflowName.trim() && createMutation.mutate(newWorkflowName.trim())}
                disabled={!newWorkflowName.trim() || createMutation.isPending}
                className="flex-1 px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors disabled:opacity-50"
              >
                {createMutation.isPending ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
