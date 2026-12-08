export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthSessionResponse {
  user: UserProfile;
  tokens: AuthTokens;
}

export interface SessionSummary {
  currentSessionId: string;
  activeSessions: number;
  linkedProviders: string[];
}

export interface ProfileResponse {
  user: UserProfile;
  session: SessionSummary;
}

export interface ActivityItem {
  id: string;
  type:
    | 'PAGE_VISIT'
    | 'SIGN_UP'
    | 'SIGN_IN'
    | 'SIGN_IN_FAILED'
    | 'TOKEN_REFRESH'
    | 'LOGOUT'
    | 'LOGOUT_ALL'
    | 'PROFILE_VIEW'
    | 'THEME_CHANGE'
    | 'INTERACTION';
  path: string | null;
  method: string | null;
  ipAddress: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface ActivityListResponse {
  items: ActivityItem[];
  total: number;
}

export interface FieldValidationDetail {
  field: string;
  messages: string[];
}

export class ApiError extends Error {
  statusCode: number;
  details?: FieldValidationDetail[];

  constructor(
    message: string,
    statusCode: number,
    details?: FieldValidationDetail[],
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export const TOKEN_STORAGE_KEY = 'solis.auth.tokens';
export const AUTH_EXPIRED_EVENT = 'solis:auth-expired';

function notifyAuthExpired(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
  }
}

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
).replace(/\/+$/, '');

export function getStoredTokens(): AuthTokens | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthTokens>;
    if (
      typeof parsed.accessToken === 'string' &&
      typeof parsed.refreshToken === 'string'
    ) {
      return {
        accessToken: parsed.accessToken,
        refreshToken: parsed.refreshToken,
        expiresIn: typeof parsed.expiresIn === 'number' ? parsed.expiresIn : 900,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function setStoredTokens(tokens: AuthTokens | null): void {
  try {
    if (!tokens) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } else {
      localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
    }
  } catch {
    // Ignore storage failures in restricted contexts.
  }
}

type RefreshAttemptResult =
  | { status: 'refreshed'; tokens: AuthTokens }
  | { status: 'invalid' }
  | { status: 'network_error' };

let inFlightRefresh: Promise<RefreshAttemptResult> | null = null;

async function attemptTokenRefresh(): Promise<RefreshAttemptResult> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const current = getStoredTokens();
  if (!current?.refreshToken) {
    return { status: 'invalid' };
  }

  inFlightRefresh = (async (): Promise<RefreshAttemptResult> => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });

      if (!response.ok) {
        setStoredTokens(null);
        return { status: 'invalid' };
      }

      const data = (await response.json()) as AuthSessionResponse;
      setStoredTokens(data.tokens);
      return { status: 'refreshed', tokens: data.tokens };
    } catch {
      return { status: 'network_error' };
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  optionalAuth?: boolean;
  retryOnUnauthorized?: boolean;
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    method = 'GET',
    body,
    auth = false,
    optionalAuth = false,
    retryOnUnauthorized = true,
  } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const tokens = getStoredTokens();
  if ((auth || optionalAuth) && tokens?.accessToken) {
    headers['Authorization'] = `Bearer ${tokens.accessToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the server. Check your connection and try again.',
      0,
    );
  }

  if (response.status === 401 && auth) {
    if (retryOnUnauthorized) {
      const refreshResult = await attemptTokenRefresh();
      if (refreshResult.status === 'refreshed') {
        return request<T>(path, { ...options, retryOnUnauthorized: false });
      }
      if (refreshResult.status === 'invalid') {
        setStoredTokens(null);
        notifyAuthExpired();
      }
    } else {
      setStoredTokens(null);
      notifyAuthExpired();
    }
  }

  const isJson = response.headers
    .get('content-type')
    ?.includes('application/json');
  const payload = isJson ? await response.json() : null;

  if (!response.ok) {
    const message =
      payload && typeof payload.message === 'string'
        ? payload.message
        : 'Something went wrong. Please try again.';
    const details =
      payload && Array.isArray(payload.details)
        ? (payload.details as FieldValidationDetail[])
        : undefined;
    throw new ApiError(message, response.status, details);
  }

  return payload as T;
}

export const apiClient = {
  signUp(input: { name: string; email: string; password: string }) {
    return request<AuthSessionResponse>('/auth/signup', {
      method: 'POST',
      body: input,
    });
  },

  signIn(input: { email: string; password: string }) {
    return request<AuthSessionResponse>('/auth/signin', {
      method: 'POST',
      body: input,
    });
  },

  signInWithGoogle(input: { credential: string }) {
    return request<AuthSessionResponse>('/auth/google', {
      method: 'POST',
      body: input,
    });
  },

  getProfile() {
    return request<ProfileResponse>('/auth/me', {
      method: 'GET',
      auth: true,
    });
  },

  logout() {
    const refreshToken = getStoredTokens()?.refreshToken;
    return request<{ message: string }>('/auth/logout', {
      method: 'POST',
      body: refreshToken ? { refreshToken } : undefined,
      optionalAuth: true,
      retryOnUnauthorized: false,
    });
  },

  logoutAll() {
    return request<{ message: string; revokedSessions: number }>(
      '/auth/logout-all',
      {
        method: 'POST',
        auth: true,
      },
    );
  },

  getActivity(limit = 12) {
    return request<ActivityListResponse>(`/activity?limit=${limit}`, {
      method: 'GET',
      auth: true,
    });
  },

  async recordVisit(input: {
    type: 'PAGE_VISIT' | 'THEME_CHANGE' | 'INTERACTION';
    path: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    if (import.meta.env.MODE === 'test') {
      return;
    }
    try {
      await request('/activity/visit', {
        method: 'POST',
        body: input,
        optionalAuth: true,
        retryOnUnauthorized: false,
      });
    } catch {
      // Telemetry failures must never interrupt the user interface.
    }
  },
};
