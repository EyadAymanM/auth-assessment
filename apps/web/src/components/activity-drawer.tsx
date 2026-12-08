import { Activity, ChevronDown, Loader2, RefreshCw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { apiClient, type ActivityItem } from '@/lib/api';
import { previewLoadingDelay } from '@/lib/demo-delay';
import { cn } from '@/lib/utils';

const ACTIVITY_LABELS: Record<ActivityItem['type'], string> = {
  PAGE_VISIT: 'Page visit',
  SIGN_UP: 'Account created',
  SIGN_IN: 'Signed in',
  SIGN_IN_FAILED: 'Failed sign-in',
  TOKEN_REFRESH: 'Session refreshed',
  LOGOUT: 'Signed out',
  LOGOUT_ALL: 'Ended all sessions',
  PROFILE_VIEW: 'Profile verified',
  THEME_CHANGE: 'Theme changed',
  INTERACTION: 'Interaction',
};

function formatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ActivityDrawer() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);

  const loadActivity = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      // DEMO_DELAY: remove this line later to skip previewing the activity loader
      await previewLoadingDelay(450);
      const data = await apiClient.getActivity(10);
      setItems(data.items);
      setTotal(data.total);
      setHasLoaded(true);
    } catch {
      setError('Could not load recent activity.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && !hasLoaded && !isLoading) {
      void loadActivity();
    }
  }, [open, hasLoaded, isLoading, loadActivity]);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-lg border border-border bg-card"
    >
      <div className="flex items-center justify-between px-5 py-4">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex flex-1 items-center gap-3 text-left cursor-pointer rounded-sm py-0.5"
          >
            <Activity
              className="h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span className="text-[15px] font-medium text-foreground">
              Recent activity
            </span>
            {hasLoaded && (
              <Badge variant="secondary" className="font-mono text-xs">
                {total}
              </Badge>
            )}
            <ChevronDown
              className={cn(
                'ml-auto h-4 w-4 text-muted-foreground transition-transform duration-200',
                open && 'rotate-180',
              )}
              aria-hidden="true"
            />
          </button>
        </CollapsibleTrigger>

        {open && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void loadActivity()}
            disabled={isLoading}
            aria-label="Refresh recent activity"
            className="ml-3 h-9 px-3 text-xs text-muted-foreground"
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        )}
      </div>

      <CollapsibleContent forceMount>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="activity-content"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="border-t border-border px-5 py-4"
            >
              {isLoading && !hasLoaded ? (
                <div
                  className="flex items-center justify-center gap-2.5 py-6 text-sm text-muted-foreground"
                  role="status"
                >
                  <Loader2
                    className="h-4 w-4 animate-spin text-primary"
                    aria-hidden="true"
                  />
                  <span>Loading activity log...</span>
                </div>
              ) : error ? (
                <p className="py-3 text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : items.length === 0 ? (
                <p className="py-3 text-sm text-muted-foreground">
                  No activity recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        <span className="font-medium text-foreground">
                          {ACTIVITY_LABELS[item.type] ?? item.type}
                        </span>
                        {item.path && (
                          <span className="font-mono text-xs text-muted-foreground">
                            {item.path}
                          </span>
                        )}
                      </div>
                      <time
                        dateTime={item.createdAt}
                        className="font-mono text-xs text-muted-foreground"
                      >
                        {formatTimestamp(item.createdAt)}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </CollapsibleContent>
    </Collapsible>
  );
}
