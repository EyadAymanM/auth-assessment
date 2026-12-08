import { PanelLeftClose, PanelLeftOpen, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { BrandMark } from '@/components/brand-mark';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface AuthShellProps {
  mode: 'signin' | 'signup';
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

const DESKTOP_BREAKPOINT_PX = 1024;
const PANEL_MIN_WIDTH_PX = 420;
const PANEL_MAX_WIDTH_PX = 600;
const PANEL_EASE = [0.22, 1, 0.36, 1] as const;

const sessionSpecRows = [
  { label: 'Token strategy', value: 'Bearer JWT · 15m TTL' },
  { label: 'Refresh rotation', value: 'SHA-256 hashed in MongoDB' },
  { label: 'Sign-out control', value: 'Immediate session revocation' },
  { label: 'Audit trail', value: 'Visits and auth events logged' },
] as const;

function getViewportWidth(): number {
  if (typeof window === 'undefined' || !window.innerWidth) {
    return 1280;
  }
  return window.innerWidth;
}

function computePanelWidth(viewportWidth: number): number {
  const target = Math.round(viewportWidth * 0.45);
  return Math.min(PANEL_MAX_WIDTH_PX, Math.max(PANEL_MIN_WIDTH_PX, target));
}

export function AuthShell({
  mode,
  title,
  subtitle,
  children,
  footer,
}: AuthShellProps) {
  const prefersReducedMotion = useReducedMotion();
  const [viewportWidth, setViewportWidth] = useState<number>(getViewportWidth);
  const [isManuallyCollapsed, setIsManuallyCollapsed] = useState(false);

  useEffect(() => {
    let rafId = 0;

    const handleResize = () => {
      cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        setViewportWidth(getViewportWidth());
      });
    };

    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const isDesktop = viewportWidth >= DESKTOP_BREAKPOINT_PX;
  const showPanel = isDesktop && !isManuallyCollapsed;
  const panelWidth = computePanelWidth(viewportWidth);

  const panelTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.42, ease: PANEL_EASE };

  const innerContentTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.34, ease: PANEL_EASE };

  return (
    <div className="flex min-h-dvh w-full overflow-x-clip bg-background text-foreground">
      <a
        href="#auth-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to form
      </a>

      {/* Editorial dark architectural panel — smoothly animates width & visibility across viewport resizes */}
      <motion.aside
        aria-label="Solis architecture overview"
        aria-hidden={!showPanel}
        inert={!showPanel ? true : undefined}
        initial={false}
        animate={{
          width: showPanel ? panelWidth : 0,
          opacity: showPanel ? 1 : 0,
        }}
        transition={panelTransition}
        className="relative shrink-0 overflow-hidden bg-panel text-panel-foreground"
      >
        {/* Fixed-width inner track prevents text reflow/squishing while the outer shutter animates */}
        <motion.div
          style={{ width: panelWidth }}
          initial={false}
          animate={{
            x: showPanel ? 0 : -28,
            opacity: showPanel ? 1 : 0,
          }}
          transition={innerContentTransition}
          className="panel-grid flex h-full min-h-dvh flex-col justify-between border-r border-panel-border p-12"
        >
          <div className="flex items-center justify-between">
            <BrandMark inverted />
            <span className="inline-flex items-center gap-2 rounded-sm border border-panel-border bg-panel-card px-2.5 py-1 font-mono text-xs text-panel-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Local &amp; Google Auth
            </span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.52, ease: PANEL_EASE }
            }
            className="my-auto max-w-md space-y-8 py-12"
          >
            <div className="space-y-4">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-primary">
                {mode === 'signin' ? 'Session access' : 'Account registration'}
              </p>
              <h2 className="font-display text-[34px] font-semibold leading-[1.15] tracking-tight text-panel-foreground">
                Server-verified accounts with clean session termination.
              </h2>
              <p className="text-[15px] leading-relaxed text-panel-muted">
                Every sign-in creates a tracked MongoDB session. Ending a
                session revokes access immediately across protected endpoints.
              </p>
            </div>

            {/* Real software architecture readout — no fabricated stats or testimonials */}
            <div className="rounded-lg border border-panel-border bg-panel-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-panel-foreground">
                  <ShieldCheck
                    className="h-4 w-4 text-primary"
                    aria-hidden="true"
                  />
                  <span>Access pipeline</span>
                </div>
                <span className="font-mono text-xs text-panel-muted">
                  /api/auth/*
                </span>
              </div>

              <dl className="divide-y divide-panel-border">
                {sessionSpecRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-4 py-2.5 text-[13px] first:pt-0 last:pb-0"
                  >
                    <dt className="text-panel-muted">{row.label}</dt>
                    <dd className="font-mono text-right text-panel-foreground">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </motion.div>

          <div className="flex items-center justify-between border-t border-panel-border pt-6 text-[13px] text-panel-muted">
            <span>Solis Workspace</span>
            <span className="font-mono">Google Sign-In · MongoDB Atlas</span>
          </div>
        </motion.div>
      </motion.aside>

      {/* Focused form column — smoothly expands and re-centers as the left panel resizes or hides */}
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header
          className={cn(
            'flex h-16 items-center justify-between border-b px-6 transition-[border-color,padding] duration-300 sm:px-10 lg:px-12',
            showPanel ? 'border-transparent lg:pt-6' : 'border-border',
          )}
        >
          <div className="flex items-center gap-3">
            {isDesktop && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setIsManuallyCollapsed((prev) => !prev)}
                aria-expanded={showPanel}
                aria-label={
                  showPanel ? 'Hide overview panel' : 'Show overview panel'
                }
                title={
                  showPanel ? 'Hide overview panel' : 'Show overview panel'
                }
                className="h-11 w-11 rounded-md border-border bg-card text-foreground"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {showPanel ? (
                    <motion.span
                      key="collapse-panel"
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.14, ease: [0.2, 0.8, 0.2, 1] }}
                      className="flex items-center justify-center"
                    >
                      <PanelLeftClose
                        className="h-[18px] w-[18px]"
                        aria-hidden="true"
                      />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="expand-panel"
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.14, ease: [0.2, 0.8, 0.2, 1] }}
                      className="flex items-center justify-center"
                    >
                      <PanelLeftOpen
                        className="h-[18px] w-[18px]"
                        aria-hidden="true"
                      />
                    </motion.span>
                  )}
                </AnimatePresence>
              </Button>
            )}

            <AnimatePresence initial={false}>
              {!showPanel && (
                <motion.div
                  key="header-brand"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.24, ease: PANEL_EASE }
                  }
                >
                  <BrandMark />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <ThemeToggle />
        </header>

        <main
          id="auth-main"
          className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10"
        >
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.4, ease: PANEL_EASE }
            }
            className="w-full max-w-[420px] space-y-7"
          >
            <div className="space-y-2">
              <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight text-foreground sm:text-[32px]">
                {title}
              </h1>
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                {subtitle}
              </p>
            </div>

            {children}

            <div className="pt-1 text-sm text-muted-foreground">{footer}</div>
          </motion.div>
        </main>
      </div>
    </div>
  );
}
