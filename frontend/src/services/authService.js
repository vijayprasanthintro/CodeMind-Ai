import api from './api';

function oauthUrl(provider) {
  const base = String(api.defaults.baseURL || '/api').replace(/\/+$/, '');
  return `${base}/auth/${provider}`;
}

export const authService = {
  oauthUrl,

  async register(payload) {
    const response = await api.post('/auth/register', payload);
    return response.data.data;
  },
  async login(payload) {
    const response = await api.post('/auth/login', payload);
    return response.data.data;
  },
  async adminLogin(payload) {
    const response = await api.post('/auth/admin/login', payload);
    return response.data.data;
  },
  async adminSession() {
    const response = await api.get('/admin/session');
    return response.data.data;
  },
  async me() {
    const response = await api.get('/auth/me');
    return response.data.data;
  },
  async logout() {
    const response = await api.post('/auth/logout');
    return response.data.data;
  },
  async forgotPassword(email) {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data.data;
  },
  async resetPassword(payload) {
    const response = await api.post('/auth/reset-password', payload);
    return response.data.data;
  }
};
