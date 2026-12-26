'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

const VISITOR_KEY = 'aayah_vid'

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY)
    if (existing && existing.length >= 8) return existing
    const fresh =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
    window.localStorage.setItem(VISITOR_KEY, fresh)
    return fresh
  } catch {
    return ''
  }
}

export function PageViewTracker() {
  const pathname = usePathname()
  const lastTrackedRef = useRef<string>('')

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return
    if (lastTrackedRef.current === pathname) return
    lastTrackedRef.current = pathname

    const visitorId = getOrCreateVisitorId()
    const payload = JSON.stringify({ path: pathname, visitorId })

    try {
      void fetch('/api/analytics/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      })
    } catch {
      // Ignore network errors for telemetry
    }
  }, [pathname])

  return null
}
