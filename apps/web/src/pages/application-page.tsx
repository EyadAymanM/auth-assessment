import { Loader2, LogOut, Mail, MonitorOff, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ActivityDrawer } from '@/components/activity-drawer';
import { BrandMark } from '@/components/brand-mark';
import { ThemeToggle } from '@/components/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/context/auth-context';

export function ApplicationPage() {
  const { user, session, signOut, signOutAll } = useAuth();
  const navigate = useNavigate();
  const [pendingLogout, setPendingLogout] = useState<'single' | 'all' | null>(
    null,
  );

  const isBusy = pendingLogout !== null;

  const handleLogout = async () => {
    setPendingLogout('single');
    try {
      await signOut();
      navigate('/signin', { replace: true });
    } finally {
      setPendingLogout(null);
    }
  };

  const handleLogoutAll = async () => {
    setPendingLogout('all');
    try {
      await signOutAll();
      navigate('/signin', { replace: true });
    } finally {
      setPendingLogout(null);
    }
  };

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      <a
        href="#app-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-6">
          <BrandMark />
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {user.email}
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main
        id="app-main"
        className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-12 sm:py-20"
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-8"
        >
          <section aria-labelledby="welcome-heading" className="space-y-4">
            <Badge variant="default" className="font-mono text-xs">
              <span
                className="h-1.5 w-1.5 rounded-full bg-primary"
                aria-hidden="true"
              />
              Active session
            </Badge>

            <h1
              id="welcome-heading"
              className="font-display text-4xl font-semibold leading-[1.12] tracking-tight text-foreground sm:text-5xl"
            >
              Welcome, {user.name}
            </h1>

            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
              Welcome to the application.
            </p>
          </section>

          <Card>
            <CardContent className="p-6">
              <div className="flex flex-col gap-5">
                <div className="flex items-start gap-4">
                  {user.avatarUrl && (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 shrink-0 rounded-full border border-border object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <Mail
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span className="truncate">{user.email}</span>
                      {session?.linkedProviders.includes('GOOGLE') && (
                        <Badge variant="secondary" className="text-xs">
                          Google
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck
                          className="h-3.5 w-3.5 text-success"
                          aria-hidden="true"
                        />
                        Verified via /api/auth/me
                      </span>
                      {session && (
                        <span className="font-mono">
                          {session.activeSessions}{' '}
                          {session.activeSessions === 1
                            ? 'active session'
                            : 'active sessions'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleLogoutAll}
                    disabled={isBusy}
                    className="w-full sm:w-auto"
                  >
                    {pendingLogout === 'all' ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Ending all sessions...</span>
                      </>
                    ) : (
                      <>
                        <MonitorOff className="h-4 w-4" aria-hidden="true" />
                        <span>Log out all devices</span>
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    onClick={handleLogout}
                    disabled={isBusy}
                    className="w-full sm:w-auto font-semibold"
                  >
                    {pendingLogout === 'single' ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Logging out...</span>
                      </>
                    ) : (
                      <>
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span>Log out</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <ActivityDrawer />
        </motion.div>
      </main>
    </div>
  );
}
