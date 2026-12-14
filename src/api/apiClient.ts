import {
  clearSession,
  loadSession,
  saveSession,
  type StoredSession,
} from '../auth/authStore.js';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  skipAuth?: boolean;
}

class WorkspaceApiClient {
  private baseUrl: string;
  private session: StoredSession | null = null;
  private refreshPromise: Promise<string | null> | null = null;
  private onSessionExpired?: () => void;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  initFromDisk(onSessionExpired?: () => void): StoredSession | null {
    this.onSessionExpired = onSessionExpired;
    this.session = loadSession();
    return this.session;
  }

  getSession(): StoredSession | null {
    return this.session;
  }

  setSession(next: StoredSession): void {
    this.session = next;
    saveSession(next);
  }

  clearAuth(): void {
    this.session = null;
    clearSession();
  }

  private buildUrl(
    endpoint: string,
    query?: Record<string, string | number | boolean | undefined | null>,
  ): string {
    const cleanPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = new URL(`${this.baseUrl}${cleanPath}`);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null && value !== '') {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  private isTokenExpiringSoon(token: string, bufferSec = 60): boolean {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return false;
      const payload = JSON.parse(
        Buffer.from(parts[1], 'base64url').toString('utf8'),
      ) as { exp?: number };
      if (!payload.exp) return false;
      return Date.now() >= (payload.exp - bufferSec) * 1000;
    } catch {
      return false;
    }
  }

  async refreshAccessToken(): Promise<string | null> {
    if (!this.session?.refreshToken) {
      return null;
    }

    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const res = await fetch(this.buildUrl('/auth/refresh'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: this.session!.refreshToken }),
        });

        if (!res.ok) {
          console.warn(`[ApiClient] Refresh token rejected (${res.status})`);
          if (res.status === 401 || res.status === 403) {
            this.clearAuth();
            this.onSessionExpired?.();
          }
          return null;
        }

        const data = (await res.json()) as {
          accessToken: string;
          refreshToken?: string;
          role?: string;
          email?: string;
        };

        const updated: StoredSession = {
          accessToken: data.accessToken,
          refreshToken: data.refreshToken ?? this.session!.refreshToken,
          role: data.role ?? this.session!.role,
          email: data.email ?? this.session!.email,
        };

        this.setSession(updated);
        console.log('[ApiClient] Access token silently refreshed');
        return updated.accessToken;
      } catch (err) {
        console.warn('[ApiClient] Network error during token refresh:', err);
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    endpoint: string,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<T> {
    const url = this.buildUrl(endpoint, options.query);

    let token = this.session?.accessToken;
    if (!options.skipAuth) {
      if (!token) {
        throw new ApiError(401, 'Not authenticated');
      }
      if (this.isTokenExpiringSoon(token)) {
        const renewed = await this.refreshAccessToken();
        if (renewed) token = renewed;
      }
    }

    const execute = (authToken?: string) => {
      const headers: Record<string, string> = {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers ?? {}),
      };
      if (!options.skipAuth && authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      return fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    };

    let res = await execute(token);

    if (res.status === 401 && !options.skipAuth) {
      const renewed = await this.refreshAccessToken();
      if (renewed) {
        res = await execute(renewed);
      }
    }

    const text = await res.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }

    if (!res.ok) {
      const msg =
        typeof parsed === 'object' &&
        parsed !== null &&
        'message' in parsed &&
        typeof (parsed as { message: unknown }).message === 'string'
          ? (parsed as { message: string }).message
          : `Request failed with status ${res.status}`;
      throw new ApiError(res.status, msg, parsed);
    }

    return parsed as T;
  }

  get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return this.request<T>('GET', endpoint, undefined, options);
  }

  post<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>('POST', endpoint, body, options);
  }

  patch<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>('PATCH', endpoint, body, options);
  }
}

export const apiClient = new WorkspaceApiClient(
  process.env.API_BASE_URL || 'http://localhost:3000',
);