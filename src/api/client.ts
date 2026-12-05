const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include', // Sends HttpOnly session cookie automatically
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body?.message ?? `Request failed (${res.status})`);
  }

  return res.json() as Promise<T>;
}

export const apiClient = {
  auth: {
    login: (email: string, password: string) =>
      request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
    me: () => request('/api/auth/me'),
  },
  projects: {
    list: () => request('/api/projects'),
    get: (id: string) => request(`/api/projects/${id}`),
    create: (data: unknown) =>
      request('/api/projects', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: unknown) =>
      request(`/api/projects/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id: string) => request(`/api/projects/${id}`, { method: 'DELETE' }),
  },
  tasks: {
    list: (projectId?: string) =>
      request(`/api/tasks${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''}`),
    create: (data: unknown) =>
      request('/api/tasks', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: unknown) =>
      request(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id: string) => request(`/api/tasks/${id}`, { method: 'DELETE' }),
  },
  kpis: {
    getConfigs: () => request('/api/kpis/configs'),
    updateConfig: (kpiNumber: number, target: number, reportingPeriod: string) =>
      request(`/api/kpis/configs/${kpiNumber}`, {
        method: 'PUT',
        body: JSON.stringify({ target, reportingPeriod }),
      }),
    getSnapshots: (kpiNumber?: number) =>
      request(`/api/kpis/snapshots${kpiNumber ? `?kpiNumber=${kpiNumber}` : ''}`),
  },
  alerts: {
    list: () => request('/api/alerts'),
    acknowledge: (id: string) =>
      request(`/api/alerts/${id}/acknowledge`, { method: 'PATCH' }),
  },
  settings: {
    get: () => request('/api/settings'),
    update: (data: unknown) =>
      request('/api/settings', { method: 'PUT', body: JSON.stringify(data) }),
  },
  auditLogs: {
    list: (entityType?: string) =>
      request(`/api/audit-logs${entityType ? `?entityType=${encodeURIComponent(entityType)}` : ''}`),
  },
  users: {
    list: () =>
      request<Array<{ id: string; name: string; email: string; role: string; title?: string | null }>>(
        '/api/users'
      ),
  },
};
