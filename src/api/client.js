import { mockRequest } from '../mocks/handlers';

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const SESSION_KEY = 'prequal.session';

export function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setSession(session) {
  if (!session) {
    sessionStorage.removeItem(SESSION_KEY);
    return;
  }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

/**
 * Fetch wrapper — routes to mock handlers by default.
 * Swap to real backend by setting VITE_USE_MOCK=false and VITE_API_BASE_URL.
 */
export async function apiRequest(method, path, { body, headers: extraHeaders } = {}) {
  const session = getSession();
  const headers = {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
    ...extraHeaders,
  };

  const apiPath = path.startsWith('/api') ? path : `${BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  if (USE_MOCK) {
    const relative = apiPath.replace(/^\/api/, '') || '/';
    const result = await mockRequest(method, relative.startsWith('/') ? relative : `/${relative}`, {
      body,
      headers,
    });
    if (!result.ok) {
      const err = new Error(result.data?.message || `Request failed (${result.status})`);
      err.status = result.status;
      err.data = result.data;
      throw err;
    }
    return result.data;
  }

  const res = await fetch(apiPath, {
    method,
    headers,
    body: body != null ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  get: (path, opts) => apiRequest('GET', path, opts),
  post: (path, body, opts) => apiRequest('POST', path, { ...opts, body }),
  put: (path, body, opts) => apiRequest('PUT', path, { ...opts, body }),
  patch: (path, body, opts) => apiRequest('PATCH', path, { ...opts, body }),
};
