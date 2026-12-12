import axios from 'axios';

const baseURL = import.meta.env.PUBLIC_API_URL;

if (!baseURL) {
  console.warn('PUBLIC_API_URL no está definida en .env: las peticiones al back van a fallar.');
}

/** Shared axios instance for the bikes API */
export const api = axios.create({
  baseURL,
  timeout: 10_000,
  headers: { Accept: 'application/json' },
});
