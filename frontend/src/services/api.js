import axios from 'axios';

export const TOKEN_KEY = 'codemind_token';

function normalizeBaseUrl(value) {
  const raw = String(value || '/api').trim().replace(/\/+$/, '');
  if (!raw) return '/api';
  if (raw.endsWith('/api')) return raw;
  return `${raw}/api`;
}

const api = axios.create({
  baseURL: normalizeBaseUrl(import.meta.env.VITE_API_URL),
  withCredentials: true,
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' }
});

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
  } catch (error) {
    return null;
  }
}

export function setStoredToken(token, remember = true) {
  try {
    if (!token) {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      return;
    }

    if (remember) {
      localStorage.setItem(TOKEN_KEY, token);
      sessionStorage.removeItem(TOKEN_KEY);
    } else {
      sessionStorage.setItem(TOKEN_KEY, token);
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch (error) {
    // Storage can be unavailable in private browsing; the httpOnly cookie still works.
  }
}

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const credentialEndpoints = ['/auth/login', '/auth/admin/login', '/auth/register'];
    const isCredentialRequest = credentialEndpoints.some((endpoint) => url.includes(endpoint));
    if (status === 401 && !isCredentialRequest) {
      setStoredToken(null);
      window.dispatchEvent(new CustomEvent('codemind:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default api;
