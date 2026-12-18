import axios from 'axios';
import { clearSession, getAccessToken } from './authStorage';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?$/;

function normalizeIsoDates(data) {
  if (!data || typeof data !== 'object') {
    return data;
  }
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
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Components such as Header and Sidebar are mounted together and may request
// the same collection at the same time. Share in-flight GETs and briefly reuse
// completed responses so navigating between screens does not immediately fetch
// the same large catalogs again over a production network.
const inFlightGets = new Map();
const recentGets = new Map();
const DEFAULT_GET_CACHE_TTL = 15_000;
const originalGet = axiosClient.get.bind(axiosClient);
axiosClient.get = (url, config = {}) => {
  if (config?.deduplicate === false) {
    return originalGet(url, config);
  }

  const params = config?.params
    ? Object.keys(config.params)
        .sort()
        .map((key) => [key, config.params[key]])
    : [];
  // Include the current token so cached data can never cross login sessions.
  const key = `${getAccessToken() || ''}|${url}|${JSON.stringify(params)}`;
  const cacheTtl = config?.cacheTtl ?? DEFAULT_GET_CACHE_TTL;
  const cached = recentGets.get(key);
  if (cacheTtl > 0 && cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.response);
  }
  if (cached) {
    recentGets.delete(key);
  }

  const existing = inFlightGets.get(key);
  if (existing) {
    return existing;
  }

  const request = originalGet(url, config)
    .then((response) => {
      if (cacheTtl > 0) {
        recentGets.set(key, { response, expiresAt: Date.now() + cacheTtl });
      }
      return response;
    })
    .finally(() => {
      if (inFlightGets.get(key) === request) {
        inFlightGets.delete(key);
      }
    });
  inFlightGets.set(key, request);
  return request;
};

// Add a request interceptor
axiosClient.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = 'Bearer ' + token;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Add a response interceptor
axiosClient.interceptors.response.use(
  (response) => {
    if (response?.config?.method && response.config.method !== 'get') {
      recentGets.clear();
    }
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
  },
);

export default axiosClient;
