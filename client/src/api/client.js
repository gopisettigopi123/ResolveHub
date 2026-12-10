import axios from 'axios';

export const api = axios.create({ baseURL: '/api/v1', timeout: 10000 });

export function errorMessage(error) {
  return error.response?.data?.error?.message ?? 'Could not reach ResolveHub. Try again.';
}
