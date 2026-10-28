import axios from 'axios';
import { clearSession, getAccessToken } from './authStorage';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?$/;

function normalizeIsoDates(data) {
  if (!data || typeof data !== 'object') return data;
  if (Array.isArray(data)) {
    for (let i = 0; i < data.length; i++) {
      data[i] = normalizeIsoDates(data[i]);
    }
    return data;
  }
  for (const key of Object.keys(data)) {
    const val = data[key];
    if (typeof val === 'string' && ISO_DATE_REGEX.test(val)) {
      data[key] = val.replace(' ', 'T') + 'Z';
    } else if (val && typeof val === 'object') {
      normalizeIsoDates(val);
    }
  }
  return data;
}

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add a request interceptor
axiosClient.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = "Bearer " + token;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add a response interceptor
axiosClient.interceptors.response.use(
  (response) => {
    if (response?.data) {
      normalizeIsoDates(response.data);
    }
    return response;
  },
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      clearSession();
      window.location.replace('/login');
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
