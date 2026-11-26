import api from './api';

export const architectureService = {
  async get(repositoryId) {
    const response = await api.get(`/architecture/${repositoryId}`);
    return response.data.data;
  },
  async generate(repositoryId) {
    const response = await api.post(`/architecture/${repositoryId}/generate`);
    return response.data.data;
  }
};
