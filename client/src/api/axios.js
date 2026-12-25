import axios from 'axios';

const fallbackUrl = '/api';
const baseURL = (import.meta.env.VITE_API_URL || fallbackUrl).replace(/\/+$/, '');

const api = axios.create({
  baseURL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('tnpsc_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
