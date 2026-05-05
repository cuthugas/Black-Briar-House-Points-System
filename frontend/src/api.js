import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4001';

export const api = axios.create({
  baseURL: `${API_URL}/api`
});

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    localStorage.setItem('blackBriarToken', token);
  } else {
    delete api.defaults.headers.common.Authorization;
    localStorage.removeItem('blackBriarToken');
  }
}

const token = localStorage.getItem('blackBriarToken');
if (token) setAuthToken(token);
