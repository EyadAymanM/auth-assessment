import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  apiClient,
  AUTH_EXPIRED_EVENT,
  getStoredTokens,
  setStoredTokens,
  TOKEN_STORAGE_KEY,
  type AuthTokens,
  type SessionSummary,
  type UserProfile,
} from '@/lib/api';
import { previewLoadingDelay } from '@/lib/demo-delay';

interface AuthContextValue {
  user: UserProfile | null;
  session: SessionSummary | null;
  isInitializing: boolean;
  isAuthenticated: boolean;
  signUp: (input: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  signIn: (input: { email: string; password: string }) => Promise<void>;
  signInWithGoogle: (credential: string) => Promise<void>;
  signOut: () => Promise<void>;
  signOutAll: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function extractJwtSubject(accessToken: string): string | null {
  try {
    const parts = accessToken.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const decoded = JSON.parse(atob(padded)) as { sub?: unknown };
    return typeof decoded.sub === 'string' ? decoded.sub : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<SessionSummary | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(() =>
    Boolean(getStoredTokens()),
  );
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    userIdRef.current = user?.id ?? null;
  }, [user]);

  const clearLocalAuthState = useCallback(() => {
    setUser(null);
    setSession(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await apiClient.getProfile();
    setUser(profile.user);
    setSession(profile.session);
  }, []);

  useEffect(() => {
    let active = true;
    const tokens = getStoredTokens();

    if (!tokens) {
      setIsInitializing(false);
      return;
    }

    const hydrate = async () => {
      try {
        // DEMO_DELAY: remove this line later to skip previewing the session loader
        await previewLoadingDelay(500);
        const profile = await apiClient.getProfile();
        if (active) {
          setUser(profile.user);
          setSession(profile.session);
        }
      } catch {
        setStoredTokens(null);
        if (active) {
          setUser(null);
          setSession(null);
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    };

    void hydrate();

    return () => {
      active = false;
    };
  }, []);

  // Synchronize auth state when a protected request detects an expired/revoked session
  // or when another browser tab signs out, signs in, or switches accounts.
  useEffect(() => {
    const handleSessionExpired = () => {
      clearLocalAuthState();
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== null && event.key !== TOKEN_STORAGE_KEY) {
        return;
      }

      if (!event.newValue) {
        clearLocalAuthState();
        return;
      }

      try {
        const parsed = JSON.parse(event.newValue) as Partial<AuthTokens>;
        if (
          typeof parsed.accessToken !== 'string' ||
          typeof parsed.refreshToken !== 'string'
        ) {
          clearLocalAuthState();
          return;
        }

        const nextUserId = extractJwtSubject(parsed.accessToken);
        const currentUserId = userIdRef.current;

        if (!currentUserId || (nextUserId && nextUserId !== currentUserId)) {
          void refreshProfile().catch(() => {
            clearLocalAuthState();
          });
        }
      } catch {
        clearLocalAuthState();
      }
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleSessionExpired);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleSessionExpired);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [clearLocalAuthState, refreshProfile]);

  const signUp = useCallback(
    async (input: { name: string; email: string; password: string }) => {
      // DEMO_DELAY: remove this line later to skip previewing the submit button spinner
      await previewLoadingDelay(650);
      const result = await apiClient.signUp(input);
      setStoredTokens(result.tokens);
      setUser(result.user);

      try {
        const profile = await apiClient.getProfile();
        setUser(profile.user);
        setSession(profile.session);
      } catch {
        // Basic user info is already available from sign-up response.
      }
    },
    [],
  );

  const signIn = useCallback(
    async (input: { email: string; password: string }) => {
      // DEMO_DELAY: remove this line later to skip previewing the submit button spinner
      await previewLoadingDelay(650);
      const result = await apiClient.signIn(input);
      setStoredTokens(result.tokens);
      setUser(result.user);

      try {
        const profile = await apiClient.getProfile();
        setUser(profile.user);
        setSession(profile.session);
      } catch {
        // Basic user info is already available from sign-in response.
      }
    },
    [],
  );

  const signInWithGoogle = useCallback(async (credential: string) => {
    // DEMO_DELAY: remove this line later to skip previewing the Google auth spinner
    await previewLoadingDelay(500);
    const result = await apiClient.signInWithGoogle({ credential });
    setStoredTokens(result.tokens);
    setUser(result.user);

    try {
      const profile = await apiClient.getProfile();
      setUser(profile.user);
      setSession(profile.session);
    } catch {
      // Basic user info is already available from Google auth response.
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      // DEMO_DELAY: remove this line later to skip previewing the sign-out spinner
      await previewLoadingDelay(500);
      await apiClient.logout();
    } catch {
      // Always clear local session even if the server request fails.
    } finally {
      setStoredTokens(null);
      clearLocalAuthState();
    }
  }, [clearLocalAuthState]);

  const signOutAll = useCallback(async () => {
    try {
      // DEMO_DELAY: remove this line later to skip previewing the sign-out spinner
      await previewLoadingDelay(500);
      await apiClient.logoutAll();
    } catch {
      // Always clear local session even if the server request fails.
    } finally {
      setStoredTokens(null);
      clearLocalAuthState();
    }
  }, [clearLocalAuthState]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isInitializing,
        isAuthenticated: Boolean(user),
        signUp,
        signIn,
        signInWithGoogle,
        signOut,
        signOutAll,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
