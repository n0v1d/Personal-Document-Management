import { fetch } from 'expo/fetch';
import type { Item, Share, User } from '../lib/types';
import type { Backend } from './backend';

export interface Session {
  url: string;
  token: string;
  user: User;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request(url: string, path: string, method: string, token?: string, body?: unknown) {
  // Also covers a sign-in saved by an older version, which could use plain HTTP.
  if (!url.startsWith('https://')) throw new ApiError(0, 'This server address is not HTTPS. Sign out and connect again.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60_000);
  try {
    const res = await fetch(`${url}/api${path}`, {
      method,
      signal: controller.signal,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: body instanceof Uint8Array ? (body as Uint8Array<ArrayBuffer>) : body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const message = await res.json().then((j: any) => j.error, () => null);
      throw new ApiError(res.status, message || `Server returned ${res.status}`);
    }
    return res.headers.get('content-type')?.includes('octet-stream')
      ? new Uint8Array(await res.arrayBuffer())
      : await res.json();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(0, 'Cannot reach the server. Check the address and your network.');
  } finally {
    clearTimeout(timer);
  }
}

export async function checkServer(url: string): Promise<{ needsSetup: boolean }> {
  const health: any = await request(url, '/health', 'GET');
  if (health?.app !== 'kagzat') throw new ApiError(0, 'That address is not a Kagzat server.');
  return health;
}

export async function signIn(url: string, path: '/login' | '/setup', body: object): Promise<Session> {
  const result: any = await request(url, path, 'POST', undefined, body);
  return { url, token: result.token, user: result.user };
}

export function createRemoteBackend(session: Session, onExpired: () => void) {
  async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
    try {
      return (await request(session.url, path, method, session.token, body)) as T;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) onExpired();
      throw err;
    }
  }
  const backend: Backend = {
    list: () => api<Item[]>('GET', '/items'),
    create: (kind, data) => api<Item>('POST', '/items', { kind, data }),
    update: (id, data) => api('PUT', `/items/${id}`, { data }),
    remove: (id) => api('DELETE', `/items/${id}`),
    addFile: (itemId, f) =>
      api('POST', `/items/${itemId}/files?name=${encodeURIComponent(f.name)}&mime=${encodeURIComponent(f.mime)}`, f.bytes),
    readFile: (fileId) => api<Uint8Array>('GET', `/files/${fileId}`),
    removeFile: (fileId) => api('DELETE', `/files/${fileId}`),
  };
  return {
    ...backend,
    family: () => api<{ id: string; name: string }[]>('GET', '/family'),
    setShares: (id: string, shares: Share[]) => api('PUT', `/items/${id}/shares`, { shares }),
    users: () => api<User[]>('GET', '/users'),
    addUser: (body: object) => api<User>('POST', '/users', body),
    updateUser: (id: string, body: object) => api<User>('PATCH', `/users/${id}`, body),
    deleteUser: (id: string) => api('DELETE', `/users/${id}`),
    changePassword: (current: string, next: string) => api('POST', '/password', { current, next }),
    logout: () => api('POST', '/logout'),
    deleteAccount: (password: string) => api('DELETE', '/me', { password }),
  };
}

export type RemoteBackend = ReturnType<typeof createRemoteBackend>;
