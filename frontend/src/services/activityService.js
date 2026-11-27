import api from './api';

export const activityService = {
  async list(params = {}) {
    const response = await api.get('/activity', { params });
    return response.data.data;
  }
};
