import api from './api';

export const githubService = {
  async status() {
    const response = await api.get('/github/status');
    return response.data.data;
  },
  async oauthStart() {
    const response = await api.get('/github/oauth/start');
    return response.data.data;
  },
  async disconnect() {
    const response = await api.post('/github/disconnect');
    return response.data.data;
  },
  async account() {
    const response = await api.get('/github/account');
    return response.data.data;
  },
  async repositories(page = 1) {
    const response = await api.get('/github/repos', { params: { page } });
    return response.data.data;
  },
  async branches(owner, repo) {
    const response = await api.get(`/github/repos/${owner}/${repo}/branches`);
    return response.data.data;
  },
  async repository(owner, repo) {
    const response = await api.get(`/github/repos/${owner}/${repo}`);
    return response.data.data;
  },
  async parseUrl(url) {
    const response = await api.get('/github/parse-url', { params: { url } });
    return response.data.data;
  },
  async publicRepository(owner, repo) {
    const response = await api.get(`/github/public/${owner}/${repo}`);
    return response.data.data;
  }
};
