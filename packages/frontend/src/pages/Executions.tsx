import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle, XCircle, Clock, RefreshCw, StopCircle, Trash2, Eye } from 'lucide-react';
import { executionsApi } from '../lib/api';
import { formatDistanceToNow, format } from 'date-fns';
import toast from 'react-hot-toast';

const statusColors: Record<string, string> = {
  SUCCESS: 'text-green-500',
  ERROR: 'text-red-500',
  RUNNING: 'text-yellow-500',
  CANCELED: 'text-gray-500',
  WAITING: 'text-blue-500',
  NEW: 'text-gray-400',
};

const statusIcons: Record<string, React.ComponentType<{ className?: string; size?: number }>> = {
  SUCCESS: CheckCircle,
  ERROR: XCircle,
  RUNNING: Clock,
  CANCELED: StopCircle,
  WAITING: Clock,
  NEW: Clock,
};

export default function Executions() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selectedExecution, setSelectedExecution] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['executions', { page, status: statusFilter }],
    queryFn: () => executionsApi.list({ page, status: statusFilter || undefined }),
  });

  const { data: summaryData } = useQuery({
    queryKey: ['executionSummary'],
    queryFn: () => executionsApi.summary(),
  });

  const stopMutation = useMutation({
    mutationFn: (id: string) => executionsApi.stop(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['executions'] });
      toast.success('Execution stopped');
    },
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => executionsApi.retry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['executions'] });
      toast.success('Execution retried');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => executionsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['executions'] });
      toast.success('Execution deleted');
    },
  });

  const executions = data?.data?.data || [];
  const pagination = data?.data?.pagination;
  const summary = summaryData?.data?.data || { total: 0, success: 0, error: 0, running: 0 };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Executions</h1>
          <p className="text-gray-400">Monitor your workflow executions</p>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total', value: summary.total, color: 'text-white' },
          { label: 'Success', value: summary.success, color: 'text-green-500' },
          { label: 'Error', value: summary.error, color: 'text-red-500' },
          { label: 'Running', value: summary.running, color: 'text-yellow-500' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-dark-card border border-dark-border rounded-lg p-4">
            <div className="text-gray-400 text-sm">{label}</div>
            <div className={`text-2xl font-bold ${color}`}>{value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-4 py-2 bg-dark-card border border-dark-border rounded-lg focus:outline-none focus:border-primary-500"
        >
          <option value="">All Statuses</option>
          <option value="SUCCESS">Success</option>
          <option value="ERROR">Error</option>
          <option value="RUNNING">Running</option>
          <option value="CANCELED">Canceled</option>
        </select>
      </div>

      {/* Execution List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary-500"></div>
        </div>
      ) : executions.length === 0 ? (
        <div className="text-center py-12 bg-dark-card border border-dark-border rounded-xl">
          <p className="text-gray-400">No executions found</p>
        </div>
      ) : (
        <div className="bg-dark-card border border-dark-border rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-dark-bg">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-medium text-gray-400">Status</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-gray-400">Workflow</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-gray-400">Mode</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-gray-400">Started</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-gray-400">Duration</th>
                <th className="px-6 py-4 text-right text-sm font-medium text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border">
              {executions.map((execution: any) => {
                const StatusIcon = statusIcons[execution.status] || Clock;
                const duration = execution.finishedAt
                  ? new Date(execution.finishedAt).getTime() - new Date(execution.startedAt).getTime()
                  : null;

                return (
                  <tr key={execution.id} className="hover:bg-dark-bg/50">
                    <td className="px-6 py-4">
                      <div className={`flex items-center gap-2 ${statusColors[execution.status]}`}>
                        <StatusIcon size={18} className={execution.status === 'RUNNING' ? 'animate-spin' : ''} />
                        {execution.status}
                      </div>
                    </td>
                    <td className="px-6 py-4 font-medium">{execution.workflowName}</td>
                    <td className="px-6 py-4 text-gray-400">{execution.mode}</td>
                    <td className="px-6 py-4 text-gray-400">
                      {formatDistanceToNow(new Date(execution.startedAt), { addSuffix: true })}
                    </td>
                    <td className="px-6 py-4 text-gray-400">
                      {duration !== null ? `${(duration / 1000).toFixed(2)}s` : '-'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedExecution(execution)}
                          className="p-2 hover:bg-dark-border rounded-lg transition-colors"
                          title="View Details"
                        >
                          <Eye size={18} />
                        </button>
                        {execution.status === 'RUNNING' && (
                          <button
                            onClick={() => stopMutation.mutate(execution.id)}
                            className="p-2 hover:bg-dark-border rounded-lg transition-colors text-red-400"
                            title="Stop"
                          >
                            <StopCircle size={18} />
                          </button>
                        )}
                        {execution.status === 'ERROR' && (
                          <button
                            onClick={() => retryMutation.mutate(execution.id)}
                            className="p-2 hover:bg-dark-border rounded-lg transition-colors text-blue-400"
                            title="Retry"
                          >
                            <RefreshCw size={18} />
                          </button>
                        )}
                        <button
                          onClick={() => {
                            if (confirm('Delete this execution?')) {
                              deleteMutation.mutate(execution.id);
                            }
                          }}
                          className="p-2 hover:bg-dark-border rounded-lg transition-colors text-red-400"
                          title="Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-4 py-2 bg-dark-card border border-dark-border rounded-lg hover:bg-dark-border disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-gray-400">
            Page {page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page === pagination.totalPages}
            className="px-4 py-2 bg-dark-card border border-dark-border rounded-lg hover:bg-dark-border disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      {/* Execution Details Modal */}
      {selectedExecution && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-card border border-dark-border rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">Execution Details</h2>
              <button
                onClick={() => setSelectedExecution(null)}
                className="p-2 hover:bg-dark-border rounded-lg"
              >
                &times;
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="text-gray-400 text-sm">ID</div>
                <div className="font-mono text-sm">{selectedExecution.id}</div>
              </div>
              <div>
                <div className="text-gray-400 text-sm">Workflow</div>
                <div>{selectedExecution.workflowName}</div>
              </div>
              <div>
                <div className="text-gray-400 text-sm">Status</div>
                <div className={statusColors[selectedExecution.status]}>
                  {selectedExecution.status}
                </div>
              </div>
              <div>
                <div className="text-gray-400 text-sm">Started At</div>
                <div>{format(new Date(selectedExecution.startedAt), 'PPpp')}</div>
              </div>
              {selectedExecution.finishedAt && (
                <div>
                  <div className="text-gray-400 text-sm">Finished At</div>
                  <div>{format(new Date(selectedExecution.finishedAt), 'PPpp')}</div>
                </div>
              )}
              {selectedExecution.error && (
                <div>
                  <div className="text-gray-400 text-sm">Error</div>
                  <pre className="bg-dark-bg p-4 rounded-lg text-red-400 text-sm overflow-x-auto">
                    {JSON.stringify(selectedExecution.error, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
