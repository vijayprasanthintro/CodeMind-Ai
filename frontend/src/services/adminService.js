import api from './api';

export const adminService = {
  async summary() {
    const response = await api.get('/admin/summary');
    return response.data.data;
  },
  async users(params = {}) {
    const response = await api.get('/admin/users', { params });
    return response.data.data;
  },
  async user(id) {
    const response = await api.get(`/admin/users/${id}`);
    return response.data.data.user;
  },
  async updateUser(id, payload) {
    const response = await api.patch(`/admin/users/${id}`, payload);
    return response.data.data.user;
  },
  async activity(params = {}) {
    const response = await api.get('/admin/activity', { params });
    return response.data.data;
  },
  async auditLogs(params = {}) {
    const response = await api.get('/admin/audit-logs', { params });
    return response.data.data;
  },
  async projects(params = {}) {
    const response = await api.get('/admin/projects', { params });
    return response.data.data;
  },
  async analysis(params = {}) {
    const response = await api.get('/admin/analysis', { params });
    return response.data.data;
  },
  async analytics(params = {}) {
    const response = await api.get('/admin/analytics', { params });
    return response.data.data;
  },
  async settings() {
    const response = await api.get('/admin/settings');
    return response.data.data;
  },
  async aiUsage(params = {}) {
    const response = await api.get('/admin/ai-usage', { params });
    return response.data.data;
  },
  async systemHealth() {
    const response = await api.get('/admin/system/health');
    return response.data.data;
  },
  async security() {
    const response = await api.get('/admin/security');
    return response.data.data;
  },
  async project(id) {
    const response = await api.get(`/admin/projects/${id}`);
    return response.data.data.project || response.data.data;
  },
  async updateProject(id, payload) {
    const response = await api.patch(`/admin/projects/${id}`, payload);
    return response.data.data.project || response.data.data;
  },
  async deleteUser(id, confirm = 'DELETE') {
    const response = await api.delete(`/admin/users/${id}`, { data: { confirm } });
    return response.data.data;
  },
  design: {
    async get() {
      const response = await api.get('/admin/design');
      return response.data.data;
    },
    async update(payload) {
      const response = await api.put('/admin/design', payload);
      return response.data.data;
    },
    async reset() {
      const response = await api.post('/admin/design/reset');
      return response.data.data;
    }
  }
};
