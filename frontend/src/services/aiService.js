import api from './api';

export const aiService = {
  async chat(payload) {
    const response = await api.post('/ai/chat', payload);
    return response.data.data;
  },
  async conversations(params = {}) {
    const response = await api.get('/ai/conversations', { params });
    return response.data.data;
  },
  async conversation(id) {
    const response = await api.get(`/ai/conversations/${id}`);
    return response.data.data;
  },
  async deleteConversation(id) {
    const response = await api.delete(`/ai/conversations/${id}`);
    return response.data.data;
  },
  async explainFile(payload) {
    const response = await api.post('/ai/explain-file', payload);
    return response.data.data;
  },
  async analyseProject(repositoryId) {
    const response = await api.post('/ai/analyse-project', { repositoryId });
    return response.data.data;
  },
  async generateTests(payload) {
    const response = await api.post('/ai/generate-tests', payload);
    return response.data.data;
  },
  async testPlans(repositoryId) {
    const response = await api.get('/ai/test-plans', { params: { repositoryId } });
    return response.data.data;
  },
  async impactAnalysis(payload) {
    const response = await api.post('/ai/impact-analysis', payload);
    return response.data.data;
  }
};
