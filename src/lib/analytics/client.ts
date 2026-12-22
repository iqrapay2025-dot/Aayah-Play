'use client'

import posthog from 'posthog-js'

export function trackEvent(event: string, properties?: Record<string, unknown>): void {
  if (typeof window === 'undefined') return
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return
  try {
    posthog.capture(event, properties)
  } catch {
    // Never break UI interactions on analytics errors
  }
}
