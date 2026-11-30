import api from './api';

export const designService = {
  async publicTheme() {
    const response = await api.get('/design/theme');
    return response.data.data;
  },
  async adminTheme() {
    const response = await api.get('/admin/design');
    return response.data.data;
  },
  async update(payload) {
    const response = await api.put('/admin/design', payload);
    return response.data.data;
  },
  async reset() {
    const response = await api.post('/admin/design/reset');
    return response.data.data;
  }
};
