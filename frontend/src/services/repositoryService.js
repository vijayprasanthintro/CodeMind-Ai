import api from './api';

export const repositoryService = {
  async list(params = {}) {
    const response = await api.get('/repositories', { params });
    return response.data.data;
  },
  async get(id) {
    const response = await api.get(`/repositories/${id}`);
    return response.data.data;
  },
  async create(payload) {
    const response = await api.post('/repositories', payload);
    return response.data.data.repository;
  },
  async remove(id) {
    const response = await api.delete(`/repositories/${id}`);
    return response.data.data;
  },
  async upload(id, file, onProgress) {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post(`/repositories/${id}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 300000,
      onUploadProgress: (event) => {
        if (onProgress && event.total) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      }
    });
    return response.data.data;
  },
  async connectGithub(id, payload) {
    const response = await api.post(`/repositories/${id}/connect-github`, payload);
    return response.data.data;
  },
  async index(id) {
    const response = await api.post(`/repositories/${id}/index`);
    return response.data.data;
  },
  async indexStatus(id) {
    const response = await api.get(`/repositories/${id}/index-status`);
    return response.data.data;
  }
};
