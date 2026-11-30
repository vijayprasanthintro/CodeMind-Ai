import api from './api';

export const analyticsService = {
  async workspace(params = {}) {
    const response = await api.get('/analytics/workspace', { params });
    return response.data.data;
  }
};
