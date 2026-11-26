import api from './api';

export const fileService = {
  async list(repositoryId, params = {}) {
    const response = await api.get(`/repositories/${repositoryId}/files`, { params });
    return response.data.data;
  },
  async content(repositoryId, path) {
    const response = await api.get(`/repositories/${repositoryId}/files/content`, {
      params: { path }
    });
    return response.data.data;
  },
  async search(repositoryId, q) {
    const response = await api.get(`/repositories/${repositoryId}/files/search`, {
      params: { q }
    });
    return response.data.data;
  },
  async relationships(repositoryId, params = {}) {
    const response = await api.get(`/repositories/${repositoryId}/files/relationships`, {
      params
    });
    return response.data.data;
  }
};
