import axios from 'axios';
import i18n from '../i18n';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('muday_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers['Accept-Language'] = i18n.language || 'am';
  return config;
});

let refreshPromise = null;

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original?._retry &&
      !original?.url?.includes('/auth/login') &&
      !original?.url?.includes('/auth/refresh')
    ) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_BASE_URL}/auth/refresh`, {}, { withCredentials: true })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const { data } = await refreshPromise;
        const newAccessToken = data?.data?.accessToken;
        if (newAccessToken) {
          localStorage.setItem('muday_access_token', newAccessToken);
          original.headers.Authorization = `Bearer ${newAccessToken}`;
          return apiClient(original);
        }
      } catch {
        localStorage.removeItem('muday_access_token');
        localStorage.removeItem('muday_user');
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, lang = i18n.language) {
  const msgObj = err?.response?.data?.message;
  if (msgObj && typeof msgObj === 'object') {
    return lang === 'am' ? msgObj.am || msgObj.en : msgObj.en || msgObj.am;
  }
  if (typeof msgObj === 'string') return msgObj;
  return err?.message || 'Unexpected error';
}
