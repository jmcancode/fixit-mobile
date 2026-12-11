import axios, {AxiosError, AxiosInstance} from 'axios';
import {Env} from '@/config/env';
import {fbAuth} from '@/config/firebase';

/**
 * Axios instance for fixit-server (../fixit-server). Every request gets a fresh
 * Firebase ID token so the server's requireAuth/requireAdmin middleware can
 * verify the UID. Routes are mounted under /v1 (see fixit-server/src/routes/index.js).
 *
 * We ALWAYS append exactly one `/v1`, so API_BASE_URL may be given with or
 * without it (e.g. `http://localhost:4000` or `https://host/v1`). Without this
 * normalization a base that already ends in `/v1` produced `/v1/v1/me` (404).
 */
const apiRoot = Env.apiBaseUrl.replace(/\/+$/, '').replace(/\/v1$/, '');

export const api: AxiosInstance = axios.create({
  baseURL: `${apiRoot}/v1`,
  timeout: 20000,
  headers: {'Content-Type': 'application/json'},
});

api.interceptors.request.use(async (config) => {
  const user = fbAuth().currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      config.headers = config.headers ?? {};
      config.headers.Authorization = `Bearer ${token}`;
    } catch {
      // proceed unauthenticated; server will 401 where required
    }
  }
  return config;
});

/**
 * Admin access is checked on every /admin call. When one is refused (the
 * admin role was removed, or the session was revoked), the auth provider
 * re-reads the account so the app drops out of admin mode right away.
 */
type DeniedListener = () => void;
const deniedListeners = new Set<DeniedListener>();
export function onAdminDenied(fn: DeniedListener): () => void {
  deniedListeners.add(fn);
  return () => {
    deniedListeners.delete(fn);
  };
}

api.interceptors.response.use(undefined, (error) => {
  const status = error?.response?.status;
  const url: string = error?.config?.url ?? '';
  if ((status === 401 || status === 403) && url.startsWith('/admin')) {
    deniedListeners.forEach((fn) => fn());
  }
  return Promise.reject(error);
});

export interface ApiErrorShape {
  status: number;
  message: string;
  code?: string;
}

export function toApiError(err: unknown): ApiErrorShape {
  const e = err as AxiosError<any>;
  if (e?.isAxiosError) {
    const status = e.response?.status ?? 0;
    const data = e.response?.data as any;
    // The API returns errors as `{ error: { message, code } }` (sometimes a
    // top-level `message`, or `error` as a bare string). Always resolve to a
    // STRING: a non-string message gets rendered in a <Text> and crashes the app
    // with "Objects are not valid as a React child".
    const errField =
      typeof data?.error === 'string' ? data.error : data?.error?.message;
    const message =
      data?.message ||
      errField ||
      (status === 0 ? 'Network error. Check your connection.' : e.message);
    return {status, message, code: data?.code ?? data?.error?.code};
  }
  return {status: 0, message: (err as Error)?.message ?? 'Unknown error'};
}
