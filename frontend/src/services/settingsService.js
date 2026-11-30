import api from './api';

export const settingsService = {
  async get() {
    const response = await api.get('/settings');
    return response.data.data;
  },
  async update(payload) {
    const response = await api.put('/settings', payload);
    return response.data.data;
  },
  async testAI() {
    const response = await api.post('/settings/ai/test');
    return response.data.data;
  }
};
