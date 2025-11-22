import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Workflow, Play, CheckCircle, XCircle, Clock, Plus } from 'lucide-react';
import { workflowsApi, executionsApi } from '../lib/api';
import { formatDistanceToNow } from 'date-fns';

export default function Dashboard() {
  const { data: workflowsData } = useQuery({
    queryKey: ['workflows', { pageSize: 5 }],
    queryFn: () => workflowsApi.list({ pageSize: 5 }),
  });

  const { data: executionsData } = useQuery({
    queryKey: ['executions', { pageSize: 5 }],
    queryFn: () => executionsApi.list({ pageSize: 5 }),
  });

  const { data: summaryData } = useQuery({
    queryKey: ['executionSummary'],
    queryFn: () => executionsApi.summary(),
  });

  const workflows = workflowsData?.data?.data || [];
  const executions = executionsData?.data?.data || [];
  const summary = summaryData?.data?.data || { total: 0, success: 0, error: 0, running: 0 };

  const stats = [
    { label: 'Total Workflows', value: workflowsData?.data?.pagination?.total || 0, icon: Workflow, color: 'bg-primary-600' },
    { label: 'Total Executions', value: summary.total, icon: Play, color: 'bg-blue-600' },
    { label: 'Successful', value: summary.success, icon: CheckCircle, color: 'bg-green-600' },
    { label: 'Failed', value: summary.error, icon: XCircle, color: 'bg-red-600' },
  ];

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-gray-400">Overview of your workflow automation</p>
        </div>
        <Link
          to="/workflows"
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors"
        >
          <Plus size={20} />
          New Workflow
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-dark-card border border-dark-border rounded-xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm">{label}</p>
                <p className="text-3xl font-bold mt-1">{value}</p>
              </div>
              <div className={`p-3 rounded-lg ${color}`}>
                <Icon size={24} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Workflows */}
        <div className="bg-dark-card border border-dark-border rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Recent Workflows</h2>
            <Link to="/workflows" className="text-primary-500 hover:underline text-sm">
              View all
            </Link>
          </div>
          <div className="space-y-4">
            {workflows.length === 0 ? (
              <p className="text-gray-400 text-center py-8">No workflows yet</p>
            ) : (
              workflows.map((workflow: any) => (
                <Link
                  key={workflow.id}
                  to={`/workflows/${workflow.id}`}
                  className="flex items-center justify-between p-4 bg-dark-bg rounded-lg hover:bg-dark-border transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${workflow.active ? 'bg-green-500' : 'bg-gray-500'}`} />
                    <span className="font-medium">{workflow.name}</span>
                  </div>
                  <span className="text-gray-400 text-sm">
                    {formatDistanceToNow(new Date(workflow.updatedAt), { addSuffix: true })}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Recent Executions */}
        <div className="bg-dark-card border border-dark-border rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Recent Executions</h2>
            <Link to="/executions" className="text-primary-500 hover:underline text-sm">
              View all
            </Link>
          </div>
          <div className="space-y-4">
            {executions.length === 0 ? (
              <p className="text-gray-400 text-center py-8">No executions yet</p>
            ) : (
              executions.map((execution: any) => (
                <div
                  key={execution.id}
                  className="flex items-center justify-between p-4 bg-dark-bg rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    {execution.status === 'SUCCESS' && <CheckCircle className="text-green-500" size={20} />}
                    {execution.status === 'ERROR' && <XCircle className="text-red-500" size={20} />}
                    {execution.status === 'RUNNING' && <Clock className="text-yellow-500 animate-spin" size={20} />}
                    {!['SUCCESS', 'ERROR', 'RUNNING'].includes(execution.status) && <Clock className="text-gray-500" size={20} />}
                    <div>
                      <p className="font-medium">{execution.workflowName}</p>
                      <p className="text-gray-400 text-sm">{execution.mode}</p>
                    </div>
                  </div>
                  <span className="text-gray-400 text-sm">
                    {formatDistanceToNow(new Date(execution.startedAt), { addSuffix: true })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
