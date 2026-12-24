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
        url.includes('/auth/login') ||  // wrong password: show the error, no reload
        url.includes('/auth/google') || // rejected Google token: same
        err.response.data?.code === 'GCR_TOKEN_EXPIRED'; // the Google token expired, not the app session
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
