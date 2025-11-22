import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Key, Trash2, Edit2, CheckCircle } from 'lucide-react';
import { credentialsApi } from '../lib/api';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const credentialTypes = [
  { name: 'httpBasicAuth', displayName: 'HTTP Basic Auth' },
  { name: 'httpBearerAuth', displayName: 'HTTP Bearer Token' },
  { name: 'apiKey', displayName: 'API Key' },
  { name: 'oauth2', displayName: 'OAuth2' },
];

export default function Credentials() {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingCredential, setEditingCredential] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'apiKey',
    data: {} as Record<string, string>,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['credentials'],
    queryFn: () => credentialsApi.list(),
  });

  const createMutation = useMutation({
    mutationFn: (data: { name: string; type: string; data: Record<string, unknown> }) =>
      credentialsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['credentials'] });
      setShowModal(false);
      resetForm();
      toast.success('Credential created');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error?.message || 'Failed to create credential');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name?: string; data?: Record<string, unknown> } }) =>
      credentialsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['credentials'] });
      setShowModal(false);
      setEditingCredential(null);
      resetForm();
      toast.success('Credential updated');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => credentialsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['credentials'] });
      toast.success('Credential deleted');
    },
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => credentialsApi.test(id),
    onSuccess: (response) => {
      const result = response.data.data;
      if (result.status === 'OK') {
        toast.success('Credential test successful');
      } else {
        toast.error(result.message || 'Credential test failed');
      }
    },
  });

  const credentials = data?.data?.data || [];

  const resetForm = () => {
    setFormData({ name: '', type: 'apiKey', data: {} });
  };

  const handleSubmit = () => {
    if (editingCredential) {
      updateMutation.mutate({
        id: editingCredential.id,
        data: { name: formData.name, data: formData.data },
      });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getFieldsForType = (type: string) => {
    switch (type) {
      case 'httpBasicAuth':
        return [
          { name: 'username', label: 'Username', type: 'text' },
          { name: 'password', label: 'Password', type: 'password' },
        ];
      case 'httpBearerAuth':
        return [{ name: 'token', label: 'Bearer Token', type: 'password' }];
      case 'apiKey':
        return [
          { name: 'apiKey', label: 'API Key', type: 'password' },
          { name: 'headerName', label: 'Header Name', type: 'text', default: 'X-API-Key' },
        ];
      case 'oauth2':
        return [
          { name: 'clientId', label: 'Client ID', type: 'text' },
          { name: 'clientSecret', label: 'Client Secret', type: 'password' },
          { name: 'accessToken', label: 'Access Token', type: 'password' },
          { name: 'refreshToken', label: 'Refresh Token', type: 'password' },
        ];
      default:
        return [];
    }
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Credentials</h1>
          <p className="text-gray-400">Manage your API keys and authentication</p>
        </div>
        <button
          onClick={() => {
            setEditingCredential(null);
            resetForm();
            setShowModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors"
        >
          <Plus size={20} />
          New Credential
        </button>
      </div>

      {/* Credential List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary-500"></div>
        </div>
      ) : credentials.length === 0 ? (
        <div className="text-center py-12 bg-dark-card border border-dark-border rounded-xl">
          <Key className="mx-auto mb-4 text-gray-400" size={48} />
          <p className="text-gray-400 mb-4">No credentials found</p>
          <button
            onClick={() => setShowModal(true)}
            className="text-primary-500 hover:underline"
          >
            Create your first credential
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {credentials.map((credential: any) => (
            <div
              key={credential.id}
              className="bg-dark-card border border-dark-border rounded-xl p-6"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-primary-600/20 rounded-lg">
                    <Key className="text-primary-500" size={24} />
                  </div>
                  <div>
                    <h3 className="font-semibold">{credential.name}</h3>
                    <p className="text-gray-400 text-sm">
                      {credentialTypes.find((t) => t.name === credential.type)?.displayName || credential.type}
                      {' • '}
                      Updated {formatDistanceToNow(new Date(credential.updatedAt), { addSuffix: true })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => testMutation.mutate(credential.id)}
                    disabled={testMutation.isPending}
                    className="flex items-center gap-2 px-4 py-2 bg-dark-border hover:bg-dark-bg rounded-lg transition-colors"
                  >
                    <CheckCircle size={18} />
                    Test
                  </button>
                  <button
                    onClick={async () => {
                      const response = await credentialsApi.get(credential.id, true);
                      const cred = response.data.data;
                      setEditingCredential(cred);
                      setFormData({
                        name: cred.name,
                        type: cred.type,
                        data: cred.data || {},
                      });
                      setShowModal(true);
                    }}
                    className="p-2 hover:bg-dark-border rounded-lg transition-colors"
                  >
                    <Edit2 size={18} />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Delete this credential?')) {
                        deleteMutation.mutate(credential.id);
                      }
                    }}
                    className="p-2 hover:bg-dark-border rounded-lg transition-colors text-red-400"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-card border border-dark-border rounded-xl p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">
              {editingCredential ? 'Edit Credential' : 'New Credential'}
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500"
                  placeholder="My API Key"
                />
              </div>

              {!editingCredential && (
                <div>
                  <label className="block text-sm font-medium mb-2">Type</label>
                  <select
                    value={formData.type}
                    onChange={(e) =>
                      setFormData({ ...formData, type: e.target.value, data: {} })
                    }
                    className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500"
                  >
                    {credentialTypes.map((type) => (
                      <option key={type.name} value={type.name}>
                        {type.displayName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {getFieldsForType(formData.type).map((field) => (
                <div key={field.name}>
                  <label className="block text-sm font-medium mb-2">{field.label}</label>
                  <input
                    type={field.type}
                    value={formData.data[field.name] || field.default || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        data: { ...formData.data, [field.name]: e.target.value },
                      })
                    }
                    className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500"
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-4 mt-6">
              <button
                onClick={() => {
                  setShowModal(false);
                  setEditingCredential(null);
                  resetForm();
                }}
                className="flex-1 px-4 py-2 bg-dark-border hover:bg-dark-bg rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={!formData.name || createMutation.isPending || updateMutation.isPending}
                className="flex-1 px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors disabled:opacity-50"
              >
                {createMutation.isPending || updateMutation.isPending
                  ? 'Saving...'
                  : editingCredential
                  ? 'Update'
                  : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
