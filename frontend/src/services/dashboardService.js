import api from './api';

export const dashboardService = {
  async health() {
    const response = await api.get('/health');
    return response.data.data;
  }
};
