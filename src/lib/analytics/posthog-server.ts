const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim()
const POSTHOG_HOST = (
  process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || 'https://us.i.posthog.com'
).replace(/\/+$/, '')

/**
 * Lightweight, non-blocking server-side PostHog event capture.
 * Safely no-ops when NEXT_PUBLIC_POSTHOG_KEY is not configured.
 */
export function captureServerEvent(
  event: string,
  distinctId: string,
  properties: Record<string, unknown> = {}
): void {
  if (!POSTHOG_KEY) return
  try {
    void fetch(`${POSTHOG_HOST}/capture/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: POSTHOG_KEY,
        event,
        distinct_id: distinctId || 'server',
        properties: {
          ...properties,
          $lib: 'aayahplay-server',
        },
        timestamp: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(3000),
    }).catch(() => {})
  } catch {
    // Analytics must never interrupt gameplay
  }
}
