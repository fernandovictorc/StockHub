import { clearSession, getToken } from './auth.js';

let unauthorizedHandler = null;

export function onUnauthorized(callback) {
  unauthorizedHandler = callback;
}

/**
 * Executa chamadas REST para /api/v1 com token Bearer e tratamento uniforme de falhas.
 */
export async function apiFetch(endpoint, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const token = getToken();
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`/api/v1${endpoint}`, {
    ...options,
    headers,
    body: options.body !== undefined && typeof options.body !== 'string'
      ? JSON.stringify(options.body)
      : options.body
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && endpoint !== '/auth/login' && !options.skipAuthRedirect) {
      clearSession();
      if (unauthorizedHandler) unauthorizedHandler();
    }
    const msg = data?.error?.message || `Erro HTTP ${response.status}`;
    const err = new Error(msg);
    err.code = data?.error?.code || 'HTTP_ERROR';
    err.status = response.status;
    throw err;
  }

  return data;
}
