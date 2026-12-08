// ============================================================================
// DEMO_DELAY_START — Optional preview delay to showcase loading spinners & states.
// To remove later: delete calls to `previewLoadingDelay(...)` across the app,
// delete this file, or set `VITE_DEMO_DELAY_MS=0` in `apps/web/.env`.
// Automatically bypassed in unit tests (`MODE === 'test'`) and defaults to 0ms
// in production builds (`PROD`) unless `VITE_DEMO_DELAY_MS` is explicitly set.
// ============================================================================

const DEFAULT_DEV_DEMO_DELAY_MS = 600;

function resolveDemoDelayMs(overrideMs?: number): number {
  if (import.meta.env.MODE === 'test') {
    return 0;
  }

  const rawEnv = import.meta.env.VITE_DEMO_DELAY_MS;
  if (rawEnv !== undefined && rawEnv !== '') {
    const parsed = Number(rawEnv);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }

  if (import.meta.env.PROD) {
    return 0;
  }

  return overrideMs ?? DEFAULT_DEV_DEMO_DELAY_MS;
}

export async function previewLoadingDelay(overrideMs?: number): Promise<void> {
  const ms = resolveDemoDelayMs(overrideMs);
  if (ms <= 0) return;

  await new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

// DEMO_DELAY_END
// ============================================================================
