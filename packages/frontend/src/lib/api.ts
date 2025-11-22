import axios from 'axios';
import { useAuthStore } from '../stores/authStore';

export const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Try to refresh token
      try {
        const response = await axios.post('/api/auth/refresh');
        const { token } = response.data.data;
        useAuthStore.setState({ token });

        // Retry the original request
        error.config.headers.Authorization = `Bearer ${token}`;
        return axios(error.config);
      } catch {
        // Refresh failed, logout
        useAuthStore.getState().logout();
      }
    }
    return Promise.reject(error);
  }
);

// API functions
export const workflowsApi = {
  list: (params?: { page?: number; pageSize?: number; search?: string; active?: boolean }) =>
    api.get('/workflows', { params }),
  get: (id: string) => api.get(`/workflows/${id}`),
  create: (data: { name: string; description?: string }) => api.post('/workflows', data),
  update: (id: string, data: unknown) => api.put(`/workflows/${id}`, data),
  delete: (id: string) => api.delete(`/workflows/${id}`),
  activate: (id: string) => api.post(`/workflows/${id}/activate`),
  deactivate: (id: string) => api.post(`/workflows/${id}/deactivate`),
  duplicate: (id: string, name?: string) => api.post(`/workflows/${id}/duplicate`, { name }),
  execute: (id: string, data?: { inputData?: unknown }) => api.post(`/workflows/${id}/execute`, data),
};

export const executionsApi = {
  list: (params?: { page?: number; pageSize?: number; workflowId?: string; status?: string }) =>
    api.get('/executions', { params }),
  get: (id: string) => api.get(`/executions/${id}`),
  summary: (workflowId?: string) => api.get('/executions/summary', { params: { workflowId } }),
  stop: (id: string) => api.post(`/executions/${id}/stop`),
  retry: (id: string) => api.post(`/executions/${id}/retry`),
  delete: (id: string) => api.delete(`/executions/${id}`),
};

export const credentialsApi = {
  list: (type?: string) => api.get('/credentials', { params: { type } }),
  get: (id: string, includeData = false) =>
    api.get(`/credentials/${id}`, { params: { includeData } }),
  create: (data: { name: string; type: string; data: Record<string, unknown> }) =>
    api.post('/credentials', data),
  update: (id: string, data: { name?: string; data?: Record<string, unknown> }) =>
    api.put(`/credentials/${id}`, data),
  delete: (id: string) => api.delete(`/credentials/${id}`),
  test: (id: string) => api.post(`/credentials/${id}/test`),
};

export const nodesApi = {
  list: (params?: { group?: string; search?: string }) => api.get('/nodes', { params }),
  get: (name: string) => api.get(`/nodes/${name}`),
};

export const usersApi = {
  updateMe: (data: { firstName?: string; lastName?: string; settings?: unknown }) =>
    api.put('/users/me', data),
  listApiKeys: () => api.get('/users/api-keys'),
  createApiKey: (label: string) => api.post('/users/api-keys', { label }),
  deleteApiKey: (id: string) => api.delete(`/users/api-keys/${id}`),
};
