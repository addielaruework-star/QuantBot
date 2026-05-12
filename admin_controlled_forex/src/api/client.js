import axios from 'axios';
import toast from 'react-hot-toast';

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const API = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000, // 15 second timeout — prevents silent hangs
});

// 🔥 Attach token to EVERY request
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Global state for refresh flow ──────────────────────────
let isRefreshing = false;
let failedQueue = [];
let logoutInProgress = false;

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

const forceLogout = () => {
  // Guard: only run once across all tabs/requests
  if (logoutInProgress) return;
  logoutInProgress = true;
  localStorage.clear();
  // Small delay so current render can finish
  setTimeout(() => {
    window.location.href = '/login';
  }, 100);
};

// 🔥 Response interceptor — handles 401 with proper token refresh
let lastToastMessage = '';
let lastToastTime = 0;

API.interceptors.response.use(
  (res) => res,
  async (err) => {
    const originalRequest = err.config;

    // ── 1. Handle 401 with token refresh ──────────────────
    if (err.response?.status === 401 && !originalRequest._retry) {
      const refreshToken = localStorage.getItem('refresh_token');

      // If no refresh token at all → logout immediately
      if (!refreshToken) {
        forceLogout();
        return Promise.reject(err);
      }

      // If a refresh is already in progress, queue this request
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return API(originalRequest);
        }).catch(e => Promise.reject(e));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post(`${API_BASE_URL}/auth/refresh`, {}, {
          headers: { Authorization: `Bearer ${refreshToken}` },
          withCredentials: true,
          timeout: 10000,
        });
        const newToken = res.data.access_token;
        localStorage.setItem('token', newToken);
        API.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        processQueue(null, newToken);
        return API(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        forceLogout();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // ── 2. Silent fail for 403 (subscription/admin gating) ─
    if (err.response?.status === 403) {
      return Promise.reject(err);
    }

    // ── 3. Smart toast — no spam, no background polls ──────
    const message = err.response?.data?.error || err.response?.data?.message;
    const status = err.response?.status;
    const url = originalRequest?.url || '';

    const isBackgroundPoll = (
      url.includes('stats') ||
      url.includes('profits') ||
      url.includes('dashboard-data') ||
      url.includes('profit-history') ||
      url.includes('analytics')
    );

    if (message && !isBackgroundPoll && status !== 401 && status !== 403) {
      const now = Date.now();
      if (message !== lastToastMessage || now - lastToastTime > 4000) {
        toast.error(message);
        lastToastMessage = message;
        lastToastTime = now;
      }
    }

    return Promise.reject(err);
  }
);

export default API;
