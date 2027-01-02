'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { AdminShareCardModal } from '@/components/AdminShareCardModal'
import { BrandLoader } from '@/components/BrandLoader'
import { BrandLogo } from '@/components/BrandLogo'
import { ThemeToggle } from '@/components/ThemeToggle'
import type { AdminDashboardData, DailyMetricPoint } from '@/lib/analytics/admin-metrics'
import { ADMIN_DATE_RANGES, type AdminDateRange } from '@/lib/analytics/posthog-query'
import { formatScheduledDateTime } from '@/lib/game/calendar'

type MetricTab = 'visitors' | 'pageViews' | 'roomsCreated' | 'playersJoined' | 'answersSubmitted'

const METRIC_TABS: { id: MetricTab; label: string; color: string }[] = [
  { id: 'visitors', label: 'Visitors', color: '#3B66F5' },
  { id: 'pageViews', label: 'Page Views', color: '#7C5CFA' },
  { id: 'roomsCreated', label: 'Sessions', color: '#00A88F' },
  { id: 'playersJoined', label: 'Players', color: '#E85D75' },
  { id: 'answersSubmitted', label: 'Answers', color: '#F4A62A' },
]

const MENTI_PALETTE = ['#3B66F5', '#00A88F', '#E85D75', '#F4A62A', '#7C5CFA', '#196CFF']

function formatRelative(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (diffSec < 60) return `${diffSec}s ago`
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  return `${Math.floor(diffSec / 86400)}d ago`
}

function formatCode(code: string): string {
  const clean = String(code ?? '').replace(/\s+/g, '')
  if (/^\d{6}$/.test(clean)) return `${clean.slice(0, 3)} ${clean.slice(3)}`
  return code
}

function escapeCsv(val: string | number): string {
  let s = String(val ?? '')
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

function FlatIcon({ children, className = 'h-4 w-4' }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

function CountryFlag({ code, name }: { code: string; name: string }) {
  const [failed, setFailed] = useState(false)
  const cc = code.trim().toLowerCase()
  if (failed || !/^[a-z]{2}$/.test(cc)) {
    return (
      <span className="inline-flex h-4 w-6 shrink-0 items-center justify-center rounded-[3px] bg-[#F4F1EA] font-mono text-[9px] font-extrabold text-[#475467]">
        {code.toUpperCase()}
      </span>
    )
  }
  return (
    <img
      src={`https://flagcdn.com/w40/${cc}.png`}
      srcSet={`https://flagcdn.com/w80/${cc}.png 2x`}
      width={24}
      height={16}
      alt={`${name} flag`}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-4 w-6 shrink-0 rounded-[3px] border border-[#E4E7EC] object-cover"
    />
  )
}

export function AdminDashboardClient() {
  const [checking, setChecking] = useState(true)
  const [configured, setConfigured] = useState(true)
  const [authenticated, setAuthenticated] = useState(false)
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)

  const [data, setData] = useState<AdminDashboardData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [pitchView, setPitchView] = useState(false)
  const [range, setRange] = useState<AdminDateRange>('14d')
  const [metricTab, setMetricTab] = useState<MetricTab>('visitors')
  const [copiedPitch, setCopiedPitch] = useState(false)
  const [hideSourceBanner, setHideSourceBanner] = useState(false)
  const [showShareCard, setShowShareCard] = useState(false)
  const [sessionToEnd, setSessionToEnd] = useState<{
    code: string
    title: string
    playersJoined: number
  } | null>(null)
  const [endingSession, setEndingSession] = useState(false)

  const fetchStats = useCallback(
    async (targetRange?: AdminDateRange) => {
      const activeRange = targetRange ?? range
      setLoading(true)
      setError('')
      try {
        const res = await fetch(`/api/admin/stats?range=${encodeURIComponent(activeRange)}`, {
          cache: 'no-store',
        })
        if (res.status === 401) {
          setAuthenticated(false)
          setData(null)
          return
        }
        if (!res.ok) {
          setError('Could not load dashboard stats.')
          return
        }
        const json = (await res.json()) as AdminDashboardData
        setData(json)
      } catch {
        setError('Network error while loading metrics.')
      } finally {
        setLoading(false)
      }
    },
    [range]
  )

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/admin/auth', { cache: 'no-store' })
        const json = await res.json().catch(() => ({}))
        if (cancelled) return
        setConfigured(json.configured !== false)
        const isAuth = Boolean(json.authenticated)
        setAuthenticated(isAuth)
        if (isAuth) await fetchStats()
      } catch {
        // Leave login gate visible
      } finally {
        if (!cancelled) setChecking(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [fetchStats])

  useEffect(() => {
    if (!authenticated || !autoRefresh) return
    const iv = setInterval(() => {
      void fetchStats()
    }, 15000)
    return () => clearInterval(iv)
  }, [authenticated, autoRefresh, fetchStats])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password.trim() || authBusy) return
    setAuthBusy(true)
    setAuthError('')
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setAuthError(json.error ?? 'Invalid password.')
        return
      }
      setPassword('')
      setAuthenticated(true)
      await fetchStats()
    } catch {
      setAuthError('Network error. Please try again.')
    } finally {
      setAuthBusy(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' }).catch(() => null)
    setAuthenticated(false)
    setData(null)
  }

  const handleConfirmEndSession = async () => {
    if (!sessionToEnd || endingSession) return
    setEndingSession(true)
    setError('')
    try {
      const res = await fetch('/api/admin/sessions/end', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: sessionToEnd.code }),
      })
      if (res.status === 401) {
        setSessionToEnd(null)
        setAuthenticated(false)
        setData(null)
        return
      }
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        setError(json.error ?? 'Could not end session.')
        setSessionToEnd(null)
        return
      }
      setSessionToEnd(null)
      await fetchStats()
    } catch {
      setError('Network error while ending session.')
      setSessionToEnd(null)
    } finally {
      setEndingSession(false)
    }
  }

  useEffect(() => {
    if (!sessionToEnd || typeof document === 'undefined') return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !endingSession) setSessionToEnd(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [sessionToEnd, endingSession])

  const handleCopyPitch = async () => {
    if (!data) return
    const t = data.totals
    const summary = [
      `aayahplay — Live Traction Summary (${data.rangeLabel})`,
      `• Unique Visitors: ${t.uniqueVisitors.toLocaleString()} (${data.today.visitors} today)`,
      `• Total Page Views: ${t.pageViews.toLocaleString()} (${data.today.pageViews} today)`,
      `• Live Quiz Sessions Hosted: ${t.roomsCreated.toLocaleString()} (${t.gamesCompleted} completed)`,
      `• Total Players Engaged: ${t.playersJoined.toLocaleString()} (avg ${t.avgPlayersPerSession}/session)`,
      `• Questions Answered: ${t.answersSubmitted.toLocaleString()} (${t.accuracyPct}% accuracy)`,
      `• Decks Generated: ${t.decksGenerated.toLocaleString()} across 14 quiz modes`,
      `• Engagement: ${t.chatMessages.toLocaleString()} chat messages · ${t.reactionsSent.toLocaleString()} live reactions`,
      ...(data.topCountries.length > 0
        ? [
            `• Countries Reached: ${data.topCountries.length} (${data.topCountries
              .slice(0, 4)
              .map(c => `${c.label} ${c.pct}%`)
              .join(', ')})`,
          ]
        : []),
      `Updated: ${new Date(data.generatedAt).toLocaleString()}`,
    ].join('\n')
    try {
      await navigator.clipboard.writeText(summary)
      setCopiedPitch(true)
      setTimeout(() => setCopiedPitch(false), 2400)
    } catch {
      // Ignore clipboard error
    }
  }

  const handleExportCsv = () => {
    if (!data) return
    const lines = [
      ['Date', 'Visitors', 'PageViews', 'SessionsHosted', 'PlayersJoined', 'AnswersSubmitted'].join(','),
      ...data.daily.map(d =>
        [d.date, d.visitors, d.pageViews, d.roomsCreated, d.playersJoined, d.answersSubmitted]
          .map(escapeCsv)
          .join(',')
      ),
      '',
      ['Code', 'Title', 'Format', 'Questions', 'Players', 'RSVPs', 'Answers', 'Status', 'ScheduledFor', 'CreatedAt'].join(','),
      ...data.recentSessions.map(s =>
        [
          s.code,
          s.title,
          s.format,
          s.questionCount,
          s.playersJoined,
          s.rsvpCount ?? 0,
          s.answersSubmitted,
          s.status,
          s.scheduledFor ? new Date(s.scheduledFor).toISOString() : '',
          new Date(s.createdAt).toISOString(),
        ]
          .map(escapeCsv)
          .join(',')
      ),
      ...(data.topCountries.length > 0
        ? [
            '',
            ['CountryCode', 'Country', 'Visitors', 'SharePct'].join(','),
            ...data.topCountries.map(c =>
              [c.key, c.label, c.count, c.pct].map(escapeCsv).join(',')
            ),
          ]
        : []),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `aayahplay-admin-metrics-${range}-${data.today.date}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  // ==================== CHECKING STATE ====================
  if (checking) {
    return <BrandLoader label="Checking admin access…" />
  }

  // ==================== LOGIN GATE ====================
  if (!authenticated) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6] px-4 py-12 text-[#101828]">
        <div className="fixed top-4 right-4 z-10">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-[400px] rounded-3xl border border-[#E4E7EC] bg-white p-8 shadow-[0_28px_70px_-34px_rgba(16,24,40,0.18)]">
          <div className="flex items-center justify-between">
            <Link href="/" className="inline-flex items-center">
              <BrandLogo size="md" />
            </Link>
            <span className="rounded-full bg-[#EEF4FF] px-3 py-1 text-[10px] font-extrabold tracking-[0.1em] text-[#3B66F5] uppercase">
              Admin
            </span>
          </div>

          <div className="mt-7 flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EEF4FF] text-[#3B66F5]">
              <FlatIcon className="h-5 w-5">
                <rect x="4" y="11" width="16" height="9" rx="2.5" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </FlatIcon>
            </span>
            <div>
              <h1 className="text-xl font-extrabold tracking-[-0.03em] text-[#101828]">
                Founder Dashboard
              </h1>
              <p className="text-xs font-medium text-[#667085]">
                Live insights &amp; pitch-ready metrics
              </p>
            </div>
          </div>

          <p className="mt-4 text-[13px] leading-relaxed text-[#475467]">
            Sign in to view real-time visitors, quiz sessions, player participation, and all-time PostHog analytics.
          </p>

          {!configured && (
            <div className="mt-5 rounded-2xl border border-[#F5A623]/40 bg-[#FEF3C7] p-3.5 text-xs font-medium text-[#92400E]">
              Set <code className="font-mono font-bold">ADMIN_DASHBOARD_SECRET</code> in your environment variables and restart the server to unlock sign-in.
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="mb-2 block text-[11px] font-extrabold tracking-[0.08em] text-[#475467] uppercase"
              >
                Admin Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="admin-password"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  autoComplete="current-password"
                  disabled={!configured}
                  className="w-full rounded-2xl border border-[#D0D5DD] bg-[#FAF9F6] px-4 py-3 pr-16 text-sm font-semibold text-[#101828] transition-colors focus:border-[#3B66F5] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#3B66F5]/12 disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  className="absolute right-3 rounded-full px-2 py-1 text-xs font-bold text-[#667085] transition-colors hover:bg-[#F4F1EA] hover:text-[#101828]"
                >
                  {showPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-xl bg-[#FFF1F1] px-3.5 py-2.5 text-xs font-bold text-[#B42318]"
              >
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={!configured || authBusy || !password.trim()}
              className="btn-slide w-full rounded-full bg-[#3B66F5] py-3.5 text-sm font-extrabold text-white shadow-[0_12px_26px_-12px_rgba(59,102,245,0.6)] hover:bg-[#2E55DC] disabled:opacity-50"
            >
              {authBusy ? 'Signing in…' : 'Open Dashboard'}
            </button>
          </form>

          <div className="mt-6 border-t border-[#E4E7EC] pt-5 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#667085] transition-colors hover:text-[#3B66F5]"
            >
              <FlatIcon className="h-3.5 w-3.5">
                <path d="M19 12H5" />
                <path d="M11 6l-6 6 6 6" />
              </FlatIcon>
              Back to aayahplay
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // ==================== AUTHENTICATED DASHBOARD ====================
  const activeTabMeta = METRIC_TABS.find(t => t.id === metricTab) ?? METRIC_TABS[0]
  const dailySeries: DailyMetricPoint[] = data?.daily ?? []
  const maxDailyVal = Math.max(1, ...dailySeries.map(d => d[metricTab]))
  const activeMetricTotal = dailySeries.reduce((sum, d) => sum + d[metricTab], 0)

  const t = data?.totals
  const today = data?.today
  const rangeLabel = data?.rangeLabel ?? ADMIN_DATE_RANGES.find(r => r.id === range)?.label ?? 'Last 14 Days'

  const kpis = [
    {
      label: 'Unique Visitors',
      value: t?.uniqueVisitors ?? 0,
      sub: `+${today?.visitors ?? 0} today`,
      color: '#3B66F5',
      discBg: 'bg-[#EEF4FF]',
      subTone: 'bg-[#EEF4FF] text-[#3B66F5]',
      icon: (
        <FlatIcon className="h-[18px] w-[18px]">
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 19c0-3.5 3.1-6 7-6s7 2.5 7 6" />
        </FlatIcon>
      ),
    },
    {
      label: 'Total Page Views',
      value: t?.pageViews ?? 0,
      sub: `+${today?.pageViews ?? 0} today`,
      color: '#7C5CFA',
      discBg: 'bg-[#EEF2FF]',
      subTone: 'bg-[#EEF2FF] text-[#1E3A8A]',
      icon: (
        <FlatIcon className="h-[18px] w-[18px]">
          <path d="M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6-10-6-10-6z" />
          <circle cx="12" cy="12" r="2.5" />
        </FlatIcon>
      ),
    },
    {
      label: 'Sessions Hosted',
      value: t?.roomsCreated ?? 0,
      sub: t?.liveRoomsNow ? `${t.liveRoomsNow} live now` : `+${today?.roomsCreated ?? 0} today`,
      color: '#00A88F',
      discBg: 'bg-[#D1FAE5]',
      subTone: 'bg-[#D1FAE5] text-[#047857]',
      icon: (
        <FlatIcon className="h-[18px] w-[18px]">
          <rect x="3" y="4" width="18" height="13" rx="2.5" />
          <path d="M8 20h8M12 17v3" />
          <path d="M10 8.5l4.5 2.5-4.5 2.5v-5z" />
        </FlatIcon>
      ),
    },
    {
      label: 'Players Engaged',
      value: t?.playersJoined ?? 0,
      sub: `+${today?.playersJoined ?? 0} today`,
      color: '#E85D75',
      discBg: 'bg-[#FFF1F1]',
      subTone: 'bg-[#FFF1F1] text-[#B42318]',
      icon: (
        <FlatIcon className="h-[18px] w-[18px]">
          <circle cx="9" cy="8.5" r="3" />
          <path d="M3.5 18.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
          <circle cx="16.5" cy="9.5" r="2.2" />
          <path d="M15.8 14c2.4.3 4.2 2 4.2 4.5" />
        </FlatIcon>
      ),
    },
    {
      label: 'Questions Answered',
      value: t?.answersSubmitted ?? 0,
      sub: `${t?.accuracyPct ?? 0}% accuracy`,
      color: '#F4A62A',
      discBg: 'bg-[#FEF3C7]',
      subTone: 'bg-[#FEF3C7] text-[#92400E]',
      icon: (
        <FlatIcon className="h-[18px] w-[18px]">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M8.5 12.2l2.3 2.3 4.7-4.9" />
        </FlatIcon>
      ),
    },
    {
      label: 'Avg Players / Room',
      value: t?.avgPlayersPerSession ?? 0,
      sub: `${t?.gamesCompleted ?? 0} completed`,
      color: '#101828',
      discBg: 'bg-[#F4F1EA]',
      subTone: 'bg-[#F4F1EA] text-[#475467]',
      icon: (
        <FlatIcon className="h-[18px] w-[18px]">
          <path d="M4 20V11" />
          <path d="M10 20V6" />
          <path d="M16 20v-7" />
          <path d="M22 20H2" />
        </FlatIcon>
      ),
    },
  ]

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#101828]">
      {/* Sleek Mentimeter Sticky Pill Header (non-sticky on narrow phones) */}
      <header className="z-30 border-b border-[#E4E7EC] bg-white/95 backdrop-blur-md sm:sticky sm:top-0">
        <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/" className="inline-flex items-center">
              <BrandLogo size="sm" />
            </Link>
            <span className="rounded-full bg-[#EEF4FF] px-3 py-1 text-[10px] font-extrabold tracking-[0.08em] text-[#3B66F5] uppercase">
              {pitchView ? 'Pitch View' : 'Analytics'}
            </span>
            {data && (
              <span
                className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold sm:inline-flex ${
                  data.source.posthogConnected
                    ? 'bg-[#D1FAE5] text-[#047857]'
                    : 'bg-[#FEF3C7] text-[#92400E]'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: data.source.posthogConnected ? '#00A88F' : '#F4A62A',
                  }}
                />
                {data.source.posthogConnected ? 'All-Time PostHog + Live Redis' : 'Live Redis Only'}
              </span>
            )}
            {t && t.liveRoomsNow > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D1FAE5] px-3 py-1 text-[11px] font-bold text-[#047857]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00A88F] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#00A88F]" />
                </span>
                {t.liveRoomsNow} live
              </span>
            )}
            {t && t.scheduledRoomsNow > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-[11px] font-bold text-[#92400E] tabular-nums">
                <span className="h-1.5 w-1.5 rounded-full bg-[#F5A623]" />
                {t.scheduledRoomsNow} scheduled
                {t.totalScheduledRsvps > 0 ? ` · ${t.totalScheduledRsvps} RSVPs` : ''}
              </span>
            )}
          </div>

          <div className="no-scrollbar flex w-full flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 sm:w-auto sm:flex-wrap sm:overflow-visible sm:pb-0">
            {!pitchView && (
              <button
                type="button"
                onClick={() => setAutoRefresh(v => !v)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                  autoRefresh
                    ? 'border-[#00A88F]/40 bg-[#D1FAE5] text-[#047857]'
                    : 'border-[#E4E7EC] bg-white text-[#475467] hover:bg-[#FAF9F6]'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: autoRefresh ? '#00A88F' : '#94A3B8' }}
                />
                {autoRefresh ? 'Live 15s' : 'Paused'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void fetchStats()}
              disabled={loading}
              className="shrink-0 rounded-full border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-xs font-bold whitespace-nowrap text-[#101828] transition-colors hover:border-[#3B66F5] hover:text-[#3B66F5] disabled:opacity-50"
            >
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={() => setPitchView(v => !v)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                pitchView
                  ? 'border-[#3B66F5] bg-[#3B66F5] text-white'
                  : 'border-[#E4E7EC] bg-white text-[#101828] hover:border-[#3B66F5] hover:text-[#3B66F5]'
              }`}
            >
              {pitchView ? 'Exit Pitch View' : 'Pitch View'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyPitch()}
              className="shrink-0 rounded-full border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-xs font-bold whitespace-nowrap text-[#101828] transition-colors hover:border-[#3B66F5] hover:text-[#3B66F5]"
            >
              {copiedPitch ? 'Copied Summary!' : 'Copy Summary'}
            </button>
            <button
              type="button"
              disabled={!data}
              onClick={() => setShowShareCard(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#3B66F5] px-3.5 py-1.5 text-xs font-extrabold whitespace-nowrap text-white transition-colors hover:bg-[#2E55DC] disabled:opacity-50"
            >
              <FlatIcon className="h-3.5 w-3.5">
                <rect x="3" y="4" width="18" height="16" rx="2.5" />
                <circle cx="8.5" cy="9.5" r="1.5" />
                <path d="M21 15l-4.5-4.5L7 20" />
              </FlatIcon>
              Share Card
            </button>
            {!pitchView && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="shrink-0 rounded-full bg-[#101828] px-3.5 py-1.5 text-xs font-bold whitespace-nowrap text-white transition-opacity hover:opacity-90"
              >
                Export CSV
              </button>
            )}
            <span className="shrink-0">
              <ThemeToggle />
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="shrink-0 rounded-full border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-bold whitespace-nowrap text-[#667085] transition-colors hover:border-[#E85D75] hover:text-[#D92D20]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        {/* Editorial Heading & Segmented Date Range Pill Bar */}
        <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-extrabold tracking-[0.14em] text-[#3B66F5] uppercase">
              aayahplay insights · {rangeLabel}
            </p>
            <h1 className="mt-1.5 text-3xl font-extrabold tracking-[-0.035em] text-[#101828] sm:text-4xl">
              {pitchView ? 'aayahplay Traction Overview' : 'Platform Analytics'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#475467]">
              {data?.source.posthogSince
                ? `All-time data since ${new Date(`${data.source.posthogSince}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })} — merged with live Redis activity.`
                : pitchView
                  ? 'Live usage snapshot across Qur’an, Sahih Hadith, Sahabah & General Knowledge quizzes.'
                  : 'Real-time visitors, quiz sessions, engagement breakdowns, and activity feed.'}
            </p>
          </div>

          <div className="flex w-full flex-col items-start gap-2 lg:w-auto lg:items-end">
            <div
              className="no-scrollbar flex w-full max-w-full flex-nowrap gap-1 overflow-x-auto rounded-full border border-[#E4E7EC] bg-[#F4F1EA] p-1 sm:w-auto sm:flex-wrap"
              role="group"
              aria-label="Select date range"
            >
              {ADMIN_DATE_RANGES.map(opt => {
                const active = range === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setRange(opt.id)
                      void fetchStats(opt.id)
                    }}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-all ${
                      active
                        ? 'bg-[#3B66F5] text-white shadow-[0_6px_16px_-8px_rgba(59,102,245,0.7)]'
                        : 'text-[#475467] hover:bg-white hover:text-[#101828]'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                )
              })}
            </div>
            {data && (
              <p className="text-[11px] font-semibold text-[#667085] tabular-nums">
                Updated {new Date(data.generatedAt).toLocaleTimeString()} · UTC daily buckets
              </p>
            )}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-2xl border border-[#E85D75]/40 bg-[#FFF1F1] px-4 py-3 text-xs font-bold text-[#B42318]"
          >
            <FlatIcon className="h-4 w-4 shrink-0">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v4M12 16h.01" />
            </FlatIcon>
            {error}
          </div>
        )}

        {data && !data.source.posthogConnected && !pitchView && !hideSourceBanner && (
          <div className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-[#F5A623]/40 bg-[#FEF3C7] px-5 py-4 text-xs text-[#92400E]">
            <div className="flex max-w-3xl items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#92400E]">
                <FlatIcon className="h-4 w-4">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4M12 16h.01" />
                </FlatIcon>
              </span>
              <div className="space-y-1">
                <p className="text-sm font-extrabold">
                  Connect historical PostHog data from launch till now
                </p>
                <p className="leading-relaxed">
                  {data.source.posthogError ? (
                    <>
                      PostHog query error: <strong>{data.source.posthogError}</strong>.{' '}
                    </>
                  ) : (
                    <>
                      Currently showing real-time Redis metrics only. To pull every historical visitor, session, and answer since launch, add these two variables to{' '}
                      <code className="font-mono font-bold">.env.local</code> and Vercel:
                    </>
                  )}
                </p>
                <p className="break-all pt-0.5 font-mono text-[11px] font-bold">
                  POSTHOG_PERSONAL_API_KEY=phx_... (query:read scope) &nbsp;·&nbsp; POSTHOG_PROJECT_ID=837169
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHideSourceBanner(true)}
              className="shrink-0 rounded-full border border-[#F5A623]/40 bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#92400E] transition-colors hover:bg-[#FAF9F6]"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 6 Open Mentimeter KPI Cards */}
        <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-6">
          {kpis.map(k => (
            <div
              key={k.label}
              className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-3.5 transition-shadow hover:shadow-[0_14px_34px_-22px_rgba(16,24,40,0.22)] sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${k.discBg}`}
                  style={{ color: k.color === '#101828' ? undefined : k.color }}
                >
                  {k.icon}
                </span>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: k.color === '#101828' ? '#667085' : k.color }}
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 sm:mt-4">
                <p className="truncate text-[11px] font-bold text-[#667085]">{k.label}</p>
                <p className="mt-1 text-2xl font-extrabold tracking-[-0.035em] text-[#101828] tabular-nums sm:text-[34px]">
                  {typeof k.value === 'number' ? k.value.toLocaleString() : k.value}
                </p>
                <span
                  className={`mt-2.5 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${k.subTone}`}
                >
                  {k.sub}
                </span>
              </div>
            </div>
          ))}
        </section>

        {/* Iconic Hairline-Baseline Mentimeter Vertical Column Chart */}
        <section className="rounded-3xl border border-[#E4E7EC] bg-white p-4 sm:p-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex flex-wrap items-baseline gap-3">
                <h2 className="text-xl font-extrabold tracking-[-0.025em] text-[#101828] sm:text-2xl">
                  {rangeLabel}
                </h2>
                <span
                  className="text-2xl font-extrabold tracking-[-0.03em] tabular-nums sm:text-3xl"
                  style={{ color: activeTabMeta.color }}
                >
                  {activeMetricTotal.toLocaleString()}
                </span>
                <span className="text-xs font-bold text-[#667085]">
                  {activeTabMeta.label.toLowerCase()} in range
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#667085]">
                {dailySeries.length === 1
                  ? `${dailySeries[0].label} (UTC)`
                  : `Daily ${activeTabMeta.label.toLowerCase()} · ${dailySeries.length} days (UTC)`}
              </p>
            </div>

            <div
              className="no-scrollbar flex max-w-full flex-nowrap gap-1 overflow-x-auto rounded-full border border-[#E4E7EC] bg-[#F4F1EA] p-1 sm:flex-wrap"
              role="tablist"
              aria-label="Chart metric selector"
            >
              {METRIC_TABS.map(tab => {
                const active = metricTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMetricTab(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-all ${
                      active
                        ? 'bg-white text-[#101828] shadow-sm'
                        : 'text-[#667085] hover:text-[#101828]'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: tab.color }}
                      aria-hidden="true"
                    />
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div
            className={`mt-8 flex h-56 items-end border-b-2 border-[#E4E7EC] sm:h-64 ${
              dailySeries.length === 1
                ? 'justify-center'
                : dailySeries.length <= 7
                  ? 'justify-center gap-3 sm:gap-5'
                  : 'gap-1.5 sm:gap-2'
            }`}
          >
            {dailySeries.map(d => {
              const val = d[metricTab]
              const pct = val > 0 ? Math.max(9, Math.round((val / maxDailyVal) * 100)) : 3
              const showDirectLabel = dailySeries.length <= 14 && (val > 0 || dailySeries.length === 1)
              return (
                <div
                  key={d.date}
                  className={`group relative flex h-full flex-col items-center justify-end ${
                    dailySeries.length === 1
                      ? 'w-28 sm:w-40'
                      : dailySeries.length <= 7
                        ? 'max-w-[110px] min-w-0 flex-1'
                        : 'min-w-0 flex-1'
                  }`}
                  title={`${d.label}: ${val.toLocaleString()} ${activeTabMeta.label.toLowerCase()}`}
                >
                  <span
                    className={`mb-1.5 text-xs font-extrabold tabular-nums transition-opacity ${
                      showDirectLabel
                        ? 'text-[#101828] opacity-100'
                        : 'text-[#475467] opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {val.toLocaleString()}
                  </span>
                  <div
                    className={`w-full rounded-t-md transition-all duration-300 ${
                      val > 0 ? '' : 'bg-[#F4F1EA]'
                    }`}
                    style={{
                      height: `${pct}%`,
                      backgroundColor: val > 0 ? activeTabMeta.color : undefined,
                      opacity: val > 0 ? 0.96 : 0.75,
                    }}
                  />
                </div>
              )
            })}
          </div>

          <div
            className={`mt-3 flex text-center text-[10px] font-bold text-[#667085] sm:text-[11px] ${
              dailySeries.length === 1
                ? 'justify-center'
                : dailySeries.length <= 7
                  ? 'justify-center gap-3 sm:gap-5'
                  : 'gap-1.5 sm:gap-2'
            }`}
          >
            {dailySeries.map((d, idx) => {
              const total = dailySeries.length
              const step = total <= 14 ? 1 : total <= 31 ? 5 : Math.ceil(total / 8)
              const showLabel = idx === 0 || idx === total - 1 || idx % step === 0
              const shortText =
                total <= 7 ? d.label : total <= 14 ? (d.label.split(' ')[1] ?? d.label) : d.label
              return (
                <span
                  key={d.date}
                  className={`truncate tabular-nums ${
                    total === 1
                      ? 'w-28 sm:w-40'
                      : total <= 7
                        ? 'max-w-[110px] min-w-0 flex-1'
                        : 'min-w-0 flex-1'
                  } ${showLabel ? 'opacity-100' : 'opacity-0'}`}
                >
                  {shortText}
                </span>
              )
            })}
          </div>
        </section>

        {/* 4 Usage Breakdown Cards (2x2 Grid) */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Top Quiz Modes */}
          <div className="rounded-3xl border border-[#E4E7EC] bg-white p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold tracking-[-0.02em] text-[#101828]">
                  Top Quiz Modes
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[#667085]">
                  {(t?.decksGenerated ?? 0).toLocaleString()} total decks generated
                </p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF4FF] text-[#3B66F5]">
                <FlatIcon className="h-4 w-4">
                  <path d="M4 6h16M4 12h10M4 18h13" />
                </FlatIcon>
              </span>
            </div>

            <div className="mt-5 space-y-3.5">
              {(data?.topModes ?? []).length === 0 ? (
                <p className="py-6 text-center text-xs font-medium text-[#667085]">
                  No decks generated yet.
                </p>
              ) : (
                (data?.topModes ?? []).slice(0, 6).map((item, idx) => (
                  <div key={item.key}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="truncate text-[#101828]">{item.label}</span>
                      <span className="shrink-0 text-[#475467] tabular-nums">
                        {item.count.toLocaleString()} · {item.pct}%
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-[#F4F1EA]">
                      <div
                        className="bar-animate h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(5, item.pct)}%`,
                          backgroundColor: MENTI_PALETTE[idx % MENTI_PALETTE.length],
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Top Pages Visited */}
          <div className="rounded-3xl border border-[#E4E7EC] bg-white p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold tracking-[-0.02em] text-[#101828]">
                  Top Pages Visited
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[#667085]">
                  Across all tracked visitors
                </p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-[#7C5CFA]">
                <FlatIcon className="h-4 w-4">
                  <rect x="3" y="4" width="18" height="16" rx="2.5" />
                  <path d="M3 9h18" />
                </FlatIcon>
              </span>
            </div>

            <div className="mt-5 space-y-3.5">
              {(data?.topPages ?? []).length === 0 ? (
                <p className="py-6 text-center text-xs font-medium text-[#667085]">
                  No page views recorded yet.
                </p>
              ) : (
                (data?.topPages ?? []).slice(0, 6).map((item, idx) => (
                  <div key={item.key}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="truncate text-[#101828]">{item.label}</span>
                      <span className="shrink-0 text-[#475467] tabular-nums">
                        {item.count.toLocaleString()} · {item.pct}%
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-[#F4F1EA]">
                      <div
                        className="bar-animate h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(5, item.pct)}%`,
                          backgroundColor: MENTI_PALETTE[(idx + 4) % MENTI_PALETTE.length],
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Formats & Engagement */}
          <div className="rounded-3xl border border-[#E4E7EC] bg-white p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold tracking-[-0.02em] text-[#101828]">
                  Formats &amp; Engagement
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[#667085]">
                  How rooms play together
                </p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D1FAE5] text-[#00A88F]">
                <FlatIcon className="h-4 w-4">
                  <path d="M12 20c4.4 0 8-3.1 8-7s-3.6-7-8-7-8 3.1-8 7c0 1.7.7 3.3 1.9 4.5L5 21l3.6-1.4c1.1.3 2.2.4 3.4.4z" />
                </FlatIcon>
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl bg-[#FAF9F6] px-2 py-3">
                <p className="text-xl font-extrabold text-[#00A88F] tabular-nums">
                  {(t?.gamesCompleted ?? 0).toLocaleString()}
                </p>
                <p className="mt-0.5 text-[10px] font-bold text-[#667085]">Completed</p>
              </div>
              <div className="rounded-2xl bg-[#FAF9F6] px-2 py-3">
                <p className="text-xl font-extrabold text-[#3B66F5] tabular-nums">
                  {(t?.chatMessages ?? 0).toLocaleString()}
                </p>
                <p className="mt-0.5 text-[10px] font-bold text-[#667085]">Chat Msgs</p>
              </div>
              <div className="rounded-2xl bg-[#FAF9F6] px-2 py-3">
                <p className="text-xl font-extrabold text-[#E85D75] tabular-nums">
                  {(t?.reactionsSent ?? 0).toLocaleString()}
                </p>
                <p className="mt-0.5 text-[10px] font-bold text-[#667085]">Reactions</p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {(data?.formats ?? []).length === 0 ? (
                <p className="py-3 text-center text-xs font-medium text-[#667085]">
                  No rooms hosted yet.
                </p>
              ) : (
                (data?.formats ?? []).map((f, idx) => (
                  <div key={f.key}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="truncate text-[#101828]">{f.label}</span>
                      <span className="shrink-0 text-[#475467] tabular-nums">
                        {f.count.toLocaleString()} · {f.pct}%
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-[#F4F1EA]">
                      <div
                        className="bar-animate h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(5, f.pct)}%`,
                          backgroundColor: MENTI_PALETTE[(idx + 1) % MENTI_PALETTE.length],
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* User Countries */}
          <div className="rounded-3xl border border-[#E4E7EC] bg-white p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold tracking-[-0.02em] text-[#101828]">
                  User Countries
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[#667085]">
                  {(data?.topCountries ?? []).length > 0
                    ? `${data!.topCountries.length} ${data!.topCountries.length === 1 ? 'country' : 'countries'} reached`
                    : 'Detected automatically via Vercel Geo & PostHog'}
                </p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D1FAE5] text-[#00A88F]">
                <FlatIcon className="h-4 w-4">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18" />
                  <path d="M12 3a13.5 13.5 0 0 1 0 18a13.5 13.5 0 0 1 0-18z" />
                </FlatIcon>
              </span>
            </div>

            <div className="mt-5 space-y-3.5">
              {(data?.topCountries ?? []).length === 0 ? (
                <p className="py-6 text-center text-xs font-medium text-[#667085]">
                  No country data yet — locations appear automatically as visitors access the live site.
                </p>
              ) : (
                (data?.topCountries ?? []).slice(0, 8).map((item, idx) => (
                  <div key={item.key}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <CountryFlag code={item.key} name={item.label} />
                        <span className="truncate text-[#101828]">{item.label}</span>
                      </span>
                      <span className="shrink-0 text-[#475467] tabular-nums">
                        {item.count.toLocaleString()} · {item.pct}%
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-[#F4F1EA]">
                      <div
                        className="bar-animate h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(5, item.pct)}%`,
                          backgroundColor: MENTI_PALETTE[(idx + 2) % MENTI_PALETTE.length],
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Editorial Recent Sessions Table (desktop) + Card List (mobile) */}
        <section className="rounded-3xl border border-[#E4E7EC] bg-white p-4 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold tracking-[-0.025em] text-[#101828]">
                Recent Sessions
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[#667085]">
                Latest live, scheduled, and completed rooms
              </p>
            </div>
            <span className="rounded-full bg-[#F4F1EA] px-3 py-1 text-[11px] font-bold text-[#475467] tabular-nums">
              {(data?.recentSessions ?? []).length} shown
            </span>
          </div>

          {/* Mobile Stacked Card List */}
          <div className="space-y-2.5 md:hidden">
            {(data?.recentSessions ?? []).length === 0 ? (
              <p className="py-8 text-center text-xs font-medium text-[#667085]">
                No sessions recorded yet — host a game to see live stats populate here.
              </p>
            ) : (
              (data?.recentSessions ?? []).slice(0, pitchView ? 10 : 25).map(s => (
                <div
                  key={`m-${s.code}-${s.createdAt}`}
                  className="rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex rounded-lg bg-[#EEF4FF] px-2.5 py-1 font-mono text-[11px] font-extrabold tracking-[0.06em] text-[#3B66F5] tabular-nums">
                      {formatCode(s.code)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-[0.05em] uppercase ${
                          s.status === 'live'
                            ? 'bg-[#D1FAE5] text-[#047857]'
                            : s.status === 'scheduled'
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : s.status === 'completed'
                                ? 'bg-[#EEF4FF] text-[#3B66F5]'
                                : 'bg-[#F4F1EA] text-[#667085]'
                        }`}
                      >
                        {s.status === 'live' && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#00A88F]" />
                        )}
                        {s.status === 'scheduled' && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#F5A623]" />
                        )}
                        {s.status}
                      </span>
                      {(s.status === 'live' || s.status === 'scheduled') && !pitchView && (
                        <button
                          type="button"
                          onClick={() =>
                            setSessionToEnd({
                              code: s.code,
                              title: s.title,
                              playersJoined: s.playersJoined,
                            })
                          }
                          className="rounded-full border border-[#E85D75]/40 bg-[#FFF1F1] px-3 py-1 text-[11px] font-extrabold text-[#B42318] transition-colors hover:border-[#E85D75] hover:bg-[#E85D75] hover:text-white"
                        >
                          End
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 truncate text-sm font-bold text-[#101828]">{s.title}</p>
                  {s.scheduledFor && (
                    <p className="mt-0.5 text-[11px] font-semibold text-[#92400E]">
                      Scheduled: {formatScheduledDateTime(s.scheduledFor)}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[#667085] tabular-nums">
                    <span>{s.format}</span>
                    {s.status === 'scheduled' ? (
                      <span className="font-extrabold text-[#047857]">
                        {s.rsvpCount ?? 0} reg
                      </span>
                    ) : (
                      <span>
                        {s.playersJoined} players
                        {s.scheduledFor && (s.rsvpCount ?? 0) > 0 ? ` / ${s.rsvpCount} reg` : ''}
                      </span>
                    )}
                    <span>{s.answersSubmitted} answers</span>
                    <span>{s.questionCount} Q</span>
                    <span>{formatRelative(s.createdAt)}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[#E4E7EC] text-[10px] font-extrabold tracking-[0.08em] text-[#667085] uppercase">
                  <th className="pb-3 pr-4">Code</th>
                  <th className="pb-3 pr-4">Quiz Title</th>
                  <th className="pb-3 pr-4">Format</th>
                  <th className="pb-3 pr-4">Players</th>
                  <th className="pb-3 pr-4">Answers</th>
                  <th className="pb-3 pr-4">Q&apos;s</th>
                  <th className="pb-3 pr-4">When</th>
                  <th className="pb-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {(data?.recentSessions ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm font-medium text-[#667085]">
                      No sessions recorded yet — host a game to see live stats populate here.
                    </td>
                  </tr>
                ) : (
                  (data?.recentSessions ?? []).slice(0, pitchView ? 10 : 25).map(s => (
                    <tr
                      key={`${s.code}-${s.createdAt}`}
                      className="border-b border-[#E4E7EC] font-medium transition-colors last:border-b-0 hover:bg-[#FAF9F6]"
                    >
                      <td className="py-3.5 pr-4">
                        <span className="inline-flex rounded-lg bg-[#EEF4FF] px-2.5 py-1 font-mono text-[11px] font-extrabold tracking-[0.06em] text-[#3B66F5] tabular-nums">
                          {formatCode(s.code)}
                        </span>
                      </td>
                      <td className="max-w-[240px] py-3.5 pr-4">
                        <p className="truncate font-bold text-[#101828]">{s.title}</p>
                        {s.scheduledFor && (
                          <p className="mt-0.5 truncate text-[10px] font-semibold text-[#92400E]">
                            {formatScheduledDateTime(s.scheduledFor)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 text-[#475467]">{s.format}</td>
                      <td className="py-3.5 pr-4 font-extrabold text-[#101828] tabular-nums">
                        {s.status === 'scheduled' ? (
                          <span className="text-[#047857]">{s.rsvpCount ?? 0} reg</span>
                        ) : (
                          <span>
                            {s.playersJoined}
                            {s.scheduledFor && (s.rsvpCount ?? 0) > 0 && (
                              <span className="ml-1 text-[10px] font-semibold text-[#667085]">
                                / {s.rsvpCount} reg
                              </span>
                            )}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 text-[#475467] tabular-nums">
                        {s.answersSubmitted}
                      </td>
                      <td className="py-3.5 pr-4 text-[#475467] tabular-nums">{s.questionCount}</td>
                      <td className="py-3.5 pr-4 text-[#667085] tabular-nums">
                        {formatRelative(s.createdAt)}
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-[0.05em] uppercase ${
                              s.status === 'live'
                                ? 'bg-[#D1FAE5] text-[#047857]'
                                : s.status === 'scheduled'
                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                  : s.status === 'completed'
                                    ? 'bg-[#EEF4FF] text-[#3B66F5]'
                                    : 'bg-[#F4F1EA] text-[#667085]'
                            }`}
                          >
                            {s.status === 'live' && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#00A88F]" />
                            )}
                            {s.status === 'scheduled' && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#F5A623]" />
                            )}
                            {s.status}
                          </span>
                          {(s.status === 'live' || s.status === 'scheduled') && !pitchView && (
                            <button
                              type="button"
                              onClick={() =>
                                setSessionToEnd({
                                  code: s.code,
                                  title: s.title,
                                  playersJoined: s.playersJoined,
                                })
                              }
                              className="rounded-full border border-[#E85D75]/40 bg-[#FFF1F1] px-2.5 py-0.5 text-[10px] font-extrabold text-[#B42318] transition-colors hover:border-[#E85D75] hover:bg-[#E85D75] hover:text-white"
                            >
                              End
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Timeline Live Activity Feed (hidden in Pitch View) */}
        {!pitchView && (
          <section className="rounded-3xl border border-[#E4E7EC] bg-white p-6 sm:p-7">
            <div className="mb-5 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold tracking-[-0.025em] text-[#101828]">
                  Live Activity Feed
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[#667085]">
                  Real-time stream across rooms, players &amp; decks
                </p>
              </div>
              <span className="rounded-full bg-[#F4F1EA] px-3 py-1 text-[11px] font-bold text-[#475467]">
                Latest 25 events
              </span>
            </div>

            {(data?.recentEvents ?? []).length === 0 ? (
              <p className="py-8 text-center text-sm font-medium text-[#667085]">
                No events recorded yet.
              </p>
            ) : (
              <div className="relative">
                <div
                  className="absolute top-3 bottom-3 left-[11px] w-[2px] rounded-full bg-[#F4F1EA]"
                  aria-hidden="true"
                />
                <ul className="space-y-1">
                  {(data?.recentEvents ?? []).slice(0, 25).map(ev => {
                    const dot =
                      ev.type === 'room_created'
                        ? '#00A88F'
                        : ev.type === 'rsvp'
                          ? '#196CFF'
                          : ev.type === 'player_joined'
                            ? '#E85D75'
                            : ev.type === 'game_finished'
                              ? '#3B66F5'
                              : ev.type === 'deck_generated'
                                ? '#F4A62A'
                                : '#7C5CFA'
                    return (
                      <li
                        key={ev.id}
                        className="relative flex flex-wrap items-center justify-between gap-2 rounded-2xl py-2.5 pr-3 pl-8 text-xs transition-colors hover:bg-[#FAF9F6]"
                      >
                        <span
                          className="absolute left-[7px] z-10 h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: dot }}
                          aria-hidden="true"
                        />
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <span className="font-extrabold text-[#101828]">{ev.label}</span>
                          <span className="truncate text-[#475467]">{ev.detail}</span>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#F4F1EA] px-2.5 py-0.5 text-[11px] font-bold text-[#667085] tabular-nums">
                          {formatRelative(ev.at)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </section>
        )}
      </main>

      {data && (
        <AdminShareCardModal
          open={showShareCard}
          onClose={() => setShowShareCard(false)}
          data={data}
          range={range}
        />
      )}

      {/* Admin End Session Confirmation Modal */}
      {sessionToEnd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-end-session-title"
          onClick={e => {
            if (e.target === e.currentTarget && !endingSession) setSessionToEnd(null)
          }}
        >
          <div className="w-full max-w-sm rounded-3xl border border-[#E4E7EC] bg-white p-6 shadow-[0_28px_70px_-28px_rgba(16,24,40,0.4)] sm:p-7">
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFF1F1] text-[#B42318]">
                <FlatIcon className="h-5 w-5">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4" />
                  <path d="M12 16h.01" />
                </FlatIcon>
              </span>
              <h2
                id="admin-end-session-title"
                className="text-xl font-extrabold tracking-[-0.025em] text-[#101828]"
              >
                Are you sure?
              </h2>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#475467]">
              Ending session{' '}
              <span className="font-mono font-extrabold text-[#3B66F5]">
                {formatCode(sessionToEnd.code)}
              </span>{' '}
              (<span className="font-bold text-[#101828]">{sessionToEnd.title}</span>) will
              immediately close the room for the host and all connected players.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={endingSession}
                onClick={() => setSessionToEnd(null)}
                className="rounded-full border border-[#E4E7EC] bg-white px-5 py-2.5 text-sm font-bold text-[#101828] transition-colors hover:border-[#3B66F5] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={endingSession}
                onClick={() => void handleConfirmEndSession()}
                className="btn-slide rounded-full bg-[#E85D75] px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-[#D92D20] disabled:opacity-60"
              >
                {endingSession ? 'Ending…' : 'End Session'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
