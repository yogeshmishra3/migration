import axios from 'axios';

// Single shared axios instance. Bearer token is injected from the AuthContext
// at request time (interceptor reads from localStorage to avoid React lifecycle
// coupling for axios). 401 responses bubble up — components handle redirects.

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 30_000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      // Soft-redirect; AuthContext will pick up the missing token next render.
      if (!location.pathname.startsWith('/login')) {
        location.assign('/login');
      }
    }
    return Promise.reject(err);
  },
);
