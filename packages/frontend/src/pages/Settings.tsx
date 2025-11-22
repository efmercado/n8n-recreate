import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { User, Key, Shield, Copy, Trash2, Plus } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { usersApi } from '../lib/api';
import toast from 'react-hot-toast';

export default function Settings() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('profile');
  const [newApiKeyLabel, setNewApiKeyLabel] = useState('');
  const [showNewApiKey, setShowNewApiKey] = useState<string | null>(null);

  const { data: apiKeysData } = useQuery({
    queryKey: ['apiKeys'],
    queryFn: () => usersApi.listApiKeys(),
  });

  const updateProfileMutation = useMutation({
    mutationFn: (data: { firstName?: string; lastName?: string }) => usersApi.updateMe(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth'] });
      toast.success('Profile updated');
    },
  });

  const createApiKeyMutation = useMutation({
    mutationFn: (label: string) => usersApi.createApiKey(label),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['apiKeys'] });
      setShowNewApiKey(response.data.data.apiKey);
      setNewApiKeyLabel('');
      toast.success('API key created');
    },
  });

  const deleteApiKeyMutation = useMutation({
    mutationFn: (id: string) => usersApi.deleteApiKey(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['apiKeys'] });
      toast.success('API key deleted');
    },
  });

  const [profile, setProfile] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
  });

  const apiKeys = apiKeysData?.data?.data || [];

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'api-keys', label: 'API Keys', icon: Key },
    { id: 'security', label: 'Security', icon: Shield },
  ];

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-gray-400">Manage your account settings</p>
      </div>

      <div className="flex gap-8">
        {/* Tabs */}
        <div className="w-48 space-y-1">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-3 w-full px-4 py-3 rounded-lg transition-colors ${
                activeTab === id
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-400 hover:bg-dark-border hover:text-white'
              }`}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 max-w-2xl">
          {activeTab === 'profile' && (
            <div className="bg-dark-card border border-dark-border rounded-xl p-6">
              <h2 className="text-lg font-semibold mb-6">Profile Information</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Email</label>
                  <input
                    type="email"
                    value={user?.email || ''}
                    disabled
                    className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg opacity-50 cursor-not-allowed"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">First Name</label>
                    <input
                      type="text"
                      value={profile.firstName}
                      onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                      className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Last Name</label>
                    <input
                      type="text"
                      value={profile.lastName}
                      onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                      className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Role</label>
                  <input
                    type="text"
                    value={user?.role || ''}
                    disabled
                    className="w-full px-4 py-2 bg-dark-bg border border-dark-border rounded-lg opacity-50 cursor-not-allowed"
                  />
                </div>
                <button
                  onClick={() => updateProfileMutation.mutate(profile)}
                  disabled={updateProfileMutation.isPending}
                  className="px-6 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors disabled:opacity-50"
                >
                  {updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'api-keys' && (
            <div className="bg-dark-card border border-dark-border rounded-xl p-6">
              <h2 className="text-lg font-semibold mb-6">API Keys</h2>
              <p className="text-gray-400 mb-6">
                API keys allow you to authenticate with the FlowForge API programmatically.
              </p>

              {/* Create new API key */}
              <div className="flex gap-4 mb-6">
                <input
                  type="text"
                  value={newApiKeyLabel}
                  onChange={(e) => setNewApiKeyLabel(e.target.value)}
                  placeholder="API key label (e.g., 'CI/CD Pipeline')"
                  className="flex-1 px-4 py-2 bg-dark-bg border border-dark-border rounded-lg focus:outline-none focus:border-primary-500"
                />
                <button
                  onClick={() => newApiKeyLabel && createApiKeyMutation.mutate(newApiKeyLabel)}
                  disabled={!newApiKeyLabel || createApiKeyMutation.isPending}
                  className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors disabled:opacity-50"
                >
                  <Plus size={18} />
                  Create
                </button>
              </div>

              {/* Show newly created API key */}
              {showNewApiKey && (
                <div className="mb-6 p-4 bg-green-600/20 border border-green-600/50 rounded-lg">
                  <p className="text-green-400 text-sm mb-2">
                    Make sure to copy your API key now. You won't be able to see it again!
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 p-2 bg-dark-bg rounded font-mono text-sm break-all">
                      {showNewApiKey}
                    </code>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(showNewApiKey);
                        toast.success('Copied to clipboard');
                      }}
                      className="p-2 hover:bg-dark-border rounded-lg transition-colors"
                    >
                      <Copy size={18} />
                    </button>
                  </div>
                  <button
                    onClick={() => setShowNewApiKey(null)}
                    className="mt-2 text-sm text-gray-400 hover:text-white"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* API keys list */}
              {apiKeys.length === 0 ? (
                <p className="text-gray-400 text-center py-8">No API keys yet</p>
              ) : (
                <div className="space-y-4">
                  {apiKeys.map((key: any) => (
                    <div
                      key={key.id}
                      className="flex items-center justify-between p-4 bg-dark-bg rounded-lg"
                    >
                      <div>
                        <div className="font-medium">{key.label}</div>
                        <div className="text-sm text-gray-400">
                          Created {new Date(key.createdAt).toLocaleDateString()}
                          {key.lastUsedAt && ` • Last used ${new Date(key.lastUsedAt).toLocaleDateString()}`}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          if (confirm('Delete this API key?')) {
                            deleteApiKeyMutation.mutate(key.id);
                          }
                        }}
                        className="p-2 hover:bg-dark-border rounded-lg transition-colors text-red-400"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'security' && (
            <div className="bg-dark-card border border-dark-border rounded-xl p-6">
              <h2 className="text-lg font-semibold mb-6">Security</h2>
              <div className="space-y-6">
                <div>
                  <h3 className="font-medium mb-2">Change Password</h3>
                  <p className="text-gray-400 text-sm mb-4">
                    Update your password to keep your account secure.
                  </p>
                  <button className="px-4 py-2 bg-dark-border hover:bg-dark-bg rounded-lg transition-colors">
                    Change Password
                  </button>
                </div>
                <div className="border-t border-dark-border pt-6">
                  <h3 className="font-medium mb-2">Active Sessions</h3>
                  <p className="text-gray-400 text-sm mb-4">
                    View and manage your active sessions across devices.
                  </p>
                  <button className="px-4 py-2 bg-dark-border hover:bg-dark-bg rounded-lg transition-colors">
                    View Sessions
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
