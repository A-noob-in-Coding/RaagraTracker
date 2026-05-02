import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// On 401 → clear auth and redirect to login.
// Exceptions: endpoints that can legitimately return 401 without meaning the
// *app* session is invalid (e.g. expired Google token on a GCR call, or the
// bootstrap /auth/me check on an expired JWT).
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      const url = err.config?.url ?? '';
      const isWhitelisted =
        url.includes('/auth/me')   ||   // bootstrap token check
        url.includes('/gcr/');          // GCR token errors are non-fatal for the session
      if (!isWhitelisted) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export default api;
