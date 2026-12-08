import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTheme } from '@/context/theme-context';

const GOOGLE_GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let gsiScriptPromise: Promise<void> | null = null;

function loadGoogleGsiScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }

  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }

  if (gsiScriptPromise) {
    return gsiScriptPromise;
  }

  gsiScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GOOGLE_GSI_SCRIPT_SRC}"]`,
    );

    if (existing) {
      if (window.google?.accounts?.id) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gsiScriptPromise = null;
          reject(new Error('Failed to load Google Sign-In script'));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GOOGLE_GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('Failed to load Google Sign-In script'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

interface GoogleSignInButtonProps {
  mode: 'signin' | 'signup';
  disabled?: boolean;
  isLoading?: boolean;
  onCredential: (credential: string) => Promise<void> | void;
  onError?: (message: string) => void;
}

export function GoogleSignInButton({
  mode,
  disabled = false,
  isLoading = false,
  onCredential,
  onError,
}: GoogleSignInButtonProps) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonSlotRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [buttonWidth, setButtonWidth] = useState<number>(380);
  const [scriptFailed, setScriptFailed] = useState(false);

  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
  }, [onCredential, onError]);

  useEffect(() => {
    if (!clientId || !containerRef.current) return;

    const updateWidth = () => {
      const measured = containerRef.current?.clientWidth ?? 380;
      const clamped = Math.max(240, Math.min(400, Math.floor(measured)));
      setButtonWidth(clamped);
    };

    updateWidth();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [clientId]);

  useEffect(() => {
    if (!clientId) return;

    let cancelled = false;

    const mountGoogleButton = async () => {
      try {
        await loadGoogleGsiScript();
        if (cancelled) return;

        const googleId = window.google?.accounts?.id;
        const slot = buttonSlotRef.current;
        if (!googleId || !slot) return;

        googleId.initialize({
          client_id: clientId,
          context: mode,
          callback: (response) => {
            if (!response.credential) {
              onErrorRef.current?.(
                'Google did not return an identity credential. Please try again.',
              );
              return;
            }
            void onCredentialRef.current(response.credential);
          },
        });

        slot.innerHTML = '';
        googleId.renderButton(slot, {
          type: 'standard',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: mode === 'signup' ? 'signup_with' : 'signin_with',
          shape: 'rectangular',
          logo_alignment: 'left',
          width: buttonWidth,
        });
      } catch {
        if (!cancelled) {
          setScriptFailed(true);
        }
      }
    };

    void mountGoogleButton();

    return () => {
      cancelled = true;
    };
  }, [clientId, mode, theme, buttonWidth]);

  if (!clientId || scriptFailed) {
    return null;
  }

  return (
    <div ref={containerRef} className="space-y-4">
      <div className="relative flex items-center" aria-hidden="true">
        <div className="flex-1 border-t border-border" />
        <span className="px-3 text-xs font-medium text-muted-foreground">
          or
        </span>
        <div className="flex-1 border-t border-border" />
      </div>

      <div className="relative flex min-h-[44px] w-full items-center justify-center">
        <div
          ref={buttonSlotRef}
          className={
            disabled || isLoading
              ? 'pointer-events-none opacity-55 transition-opacity'
              : 'transition-opacity'
          }
        />

        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 flex items-center justify-center gap-2 rounded-md border border-border bg-card/95 text-sm font-medium text-foreground"
          >
            <Loader2
              className="h-4 w-4 animate-spin text-primary"
              aria-hidden="true"
            />
            <span>Continuing with Google...</span>
          </div>
        )}
      </div>
    </div>
  );
}
