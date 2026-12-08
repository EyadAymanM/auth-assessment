import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { apiClient } from '@/lib/api';

export type Theme = 'light' | 'dark';

export interface ThemeTransitionOrigin {
  x: number;
  y: number;
}

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: (origin?: ThemeTransitionOrigin) => void;
  setTheme: (next: Theme, origin?: ThemeTransitionOrigin) => void;
}

interface ViewTransitionHandle {
  ready: Promise<void>;
  finished: Promise<void>;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionHandle;
};

const THEME_STORAGE_KEY = 'solis.theme';

// Matches design-taste-frontend motion.md click-swap timing (400-600ms) and --m-ease-enter curve
const THEME_WIPE_DURATION_MS = 480;
const THEME_WIPE_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function getInitialTheme(): Theme {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
    if (window.matchMedia?.('(prefers-color-scheme: dark)')?.matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage access errors.
  }
  return 'light';
}

function applyThemeToDom(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute(
      'content',
      theme === 'dark' ? '#12100E' : '#FAF8F5',
    );
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage failures.
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(getInitialTheme);
  const themeRef = useRef<Theme>(theme);

  useEffect(() => {
    themeRef.current = theme;
    applyThemeToDom(theme);
  }, [theme]);

  const commitTheme = useCallback(
    (next: Theme, origin?: ThemeTransitionOrigin) => {
      if (next === themeRef.current) return;

      themeRef.current = next;

      void apiClient.recordVisit({
        type: 'THEME_CHANGE',
        path: window.location.pathname,
        metadata: { theme: next },
      });

      const doc = document as DocumentWithViewTransition;
      const prefersReducedMotion =
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ??
        false;

      if (
        prefersReducedMotion ||
        typeof doc.startViewTransition !== 'function' ||
        typeof document.documentElement.animate !== 'function'
      ) {
        setThemeState(next);
        applyThemeToDom(next);
        return;
      }

      const x = origin ? origin.x : window.innerWidth - 32;
      const y = origin ? origin.y : 32;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );

      document.documentElement.classList.add('theme-transitioning');

      const transition = doc.startViewTransition(() => {
        flushSync(() => {
          setThemeState(next);
        });
        applyThemeToDom(next);
      });

      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: THEME_WIPE_DURATION_MS,
              easing: THEME_WIPE_EASING,
              pseudoElement: '::view-transition-new(root)',
            },
          );
        })
        .catch(() => {
          // Ignore AbortError if user toggles rapidly.
        });

      transition.finished
        .catch(() => {})
        .finally(() => {
          document.documentElement.classList.remove('theme-transitioning');
        });
    },
    [],
  );

  const setTheme = useCallback(
    (next: Theme, origin?: ThemeTransitionOrigin) => {
      commitTheme(next, origin);
    },
    [commitTheme],
  );

  const toggleTheme = useCallback(
    (origin?: ThemeTransitionOrigin) => {
      const next: Theme = themeRef.current === 'dark' ? 'light' : 'dark';
      commitTheme(next, origin);
    },
    [commitTheme],
  );

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
