import {
  clearAuthTokens,
  getAuthTokens,
  saveAuthTokens,
} from '../auth/secureStorage';
import { AuthTokensDTO } from '../../features/auth/auth.types';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly requestId?: string;

  constructor(status: number, code: string, message: string, requestId?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

const DEFAULT_API_URL = 'http://localhost:4000/api/v1';

export function getApiBaseUrl(): string {
  return process.env.EXPO_PUBLIC_API_URL?.trim() || DEFAULT_API_URL;
}

let refreshPromise: Promise<AuthTokensDTO | null> | null = null;
let onSessionExpiredCallback: (() => void) | null = null;

export function registerSessionExpiredHandler(cb: () => void): void {
  onSessionExpiredCallback = cb;
}

async function performTokenRefresh(): Promise<AuthTokensDTO | null> {
  const stored = await getAuthTokens();
  if (!stored?.refreshToken) {
    return null;
  }

  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: stored.refreshToken }),
    });

    if (!res.ok) {
      await clearAuthTokens();
      onSessionExpiredCallback?.();
      return null;
    }

    const json = (await res.json()) as {
      success: boolean;
      data?: AuthTokensDTO;
    };
    if (!json.success || !json.data) {
      await clearAuthTokens();
      onSessionExpiredCallback?.();
      return null;
    }

    await saveAuthTokens({
      accessToken: json.data.accessToken,
      refreshToken: json.data.refreshToken,
    });
    return json.data;
  } catch {
    return null;
  }
}

async function singleFlightRefresh(): Promise<AuthTokensDTO | null> {
  if (!refreshPromise) {
    refreshPromise = performTokenRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  authenticated?: boolean;
  retryOnUnauthorized?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    method = 'GET',
    body,
    authenticated = true,
    retryOnUnauthorized = true,
  } = options;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (authenticated) {
    const tokens = await getAuthTokens();
    if (tokens?.accessToken) {
      headers.Authorization = `Bearer ${tokens.accessToken}`;
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(408, 'TIMEOUT', 'Request timed out. Please try again.');
    }
    throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach StudyFlow server.');
  }
  clearTimeout(timeout);

  if (response.status === 401 && authenticated && retryOnUnauthorized) {
    const refreshed = await singleFlightRefresh();
    if (refreshed) {
      return apiRequest<T>(path, {
        ...options,
        retryOnUnauthorized: false,
      });
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json()) as {
    success: boolean;
    data?: T;
    error?: { code: string; message: string; requestId?: string };
  };

  if (!response.ok || !payload.success) {
    throw new ApiError(
      response.status,
      payload.error?.code ?? 'API_ERROR',
      payload.error?.message ?? 'Request failed',
      payload.error?.requestId,
    );
  }

  return payload.data as T;
}
