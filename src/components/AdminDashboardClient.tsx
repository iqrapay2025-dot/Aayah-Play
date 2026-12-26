'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ThemeToggle } from '@/components/ThemeToggle'
import type { AdminDashboardData, DailyMetricPoint } from '@/lib/analytics/admin-metrics'

type MetricTab = 'visitors' | 'pageViews' | 'roomsCreated' | 'playersJoined' | 'answersSubmitted'

const METRIC_TABS: { id: MetricTab; label: string; color: string }[] = [
  { id: 'visitors', label: 'Visitors', color: '#3B66F5' },
  { id: 'pageViews', label: 'Page Views', color: '#7C5CFA' },
  { id: 'roomsCreated', label: 'Sessions', color: '#00A88F' },
  { id: 'playersJoined', label: 'Players', color: '#E85D75' },
  { id: 'answersSubmitted', label: 'Answers', color: '#F4A62A' },
]

function formatRelative(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (diffSec < 60) return `${diffSec}s ago`
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  return `${Math.floor(diffSec / 86400)}d ago`
}

function escapeCsv(val: string | number): string {
  let s = String(val ?? '')
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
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
  const [metricTab, setMetricTab] = useState<MetricTab>('visitors')
  const [copiedPitch, setCopiedPitch] = useState(false)
  const [hideSourceBanner, setHideSourceBanner] = useState(false)

  const fetchStats = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/stats', { cache: 'no-store' })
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
  }, [])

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

  const handleCopyPitch = async () => {
    if (!data) return
    const t = data.totals
    const summary = [
      `aayahplay — Live Traction Summary`,
      `• Unique Visitors: ${t.uniqueVisitors.toLocaleString()} (${data.today.visitors} today)`,
      `• Total Page Views: ${t.pageViews.toLocaleString()} (${data.today.pageViews} today)`,
      `• Live Quiz Sessions Hosted: ${t.roomsCreated.toLocaleString()} (${t.gamesCompleted} completed)`,
      `• Total Players Engaged: ${t.playersJoined.toLocaleString()} (avg ${t.avgPlayersPerSession}/session)`,
      `• Questions Answered: ${t.answersSubmitted.toLocaleString()} (${t.accuracyPct}% accuracy)`,
      `• Decks Generated: ${t.decksGenerated.toLocaleString()} across 14 quiz modes`,
      `• Engagement: ${t.chatMessages.toLocaleString()} chat messages · ${t.reactionsSent.toLocaleString()} live reactions`,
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
      ['Code', 'Title', 'Format', 'Questions', 'Players', 'Answers', 'Status', 'CreatedAt'].join(','),
      ...data.recentSessions.map(s =>
        [
          s.code,
          s.title,
          s.format,
          s.questionCount,
          s.playersJoined,
          s.answersSubmitted,
          s.status,
          new Date(s.createdAt).toISOString(),
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `aayahplay-admin-metrics-${data.today.date}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  // ==================== CHECKING STATE ====================
  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-sm font-bold text-[#3B66F5]">
        Checking admin access…
      </div>
    )
  }

  // ==================== LOGIN GATE ====================
  if (!authenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6] px-4 py-10 text-[#101828]">
        <div className="w-full max-w-sm rounded-2xl border border-[#E5E7EB] bg-white p-7 shadow-[0_24px_60px_-34px_rgba(16,24,40,0.2)]">
          <div className="mb-6 flex items-center justify-between">
            <Link href="/" className="text-xl font-extrabold tracking-[-0.04em] text-[#101828]">
              aayah<span className="text-[#3B66F5]">play</span>
            </Link>
            <span className="rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#3B66F5] uppercase">
              Admin
            </span>
          </div>

          <h1 className="text-xl font-extrabold tracking-[-0.02em]">Founder Dashboard</h1>
          <p className="mt-1 text-xs leading-relaxed text-[#5B6472]">
            Sign in to view live visitors, sessions, quiz activity, and pitch-ready traction metrics.
          </p>

          {!configured && (
            <div className="mt-4 rounded-xl border border-[#FCD34D] bg-[#FEF3C7] p-3 text-xs font-medium text-[#92400E]">
              Set <code className="font-mono font-bold">ADMIN_DASHBOARD_SECRET</code> in your environment variables and restart the server to unlock sign-in.
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-3.5">
            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-[11px] font-bold tracking-wider text-[#475467] uppercase"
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
                  className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3.5 py-2.5 pr-14 text-sm font-medium text-[#101828] focus:border-[#3B66F5] focus:outline-none focus:ring-2 focus:ring-[#3B66F5]/20 disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  className="absolute right-3 text-xs font-bold text-[#667085] hover:text-[#101828]"
                >
                  {showPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {authError && (
              <p role="alert" className="text-xs font-semibold text-[#D92D20]">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={!configured || authBusy || !password.trim()}
              className="btn-slide w-full rounded-xl bg-[#3B66F5] py-2.5 text-sm font-extrabold text-white hover:bg-[#2E55DC] disabled:opacity-50"
            >
              {authBusy ? 'Signing in…' : 'Open Dashboard'}
            </button>
          </form>

          <div className="mt-5 border-t border-[#E5E7EB] pt-4 text-center">
            <Link href="/" className="text-xs font-semibold text-[#667085] hover:text-[#3B66F5]">
              ← Back to aayahplay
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

  const t = data?.totals
  const today = data?.today

  const kpis = [
    {
      label: 'Unique Visitors',
      value: t?.uniqueVisitors ?? 0,
      sub: `+${today?.visitors ?? 0} today`,
      color: '#3B66F5',
    },
    {
      label: 'Total Page Views',
      value: t?.pageViews ?? 0,
      sub: `+${today?.pageViews ?? 0} today`,
      color: '#7C5CFA',
    },
    {
      label: 'Sessions Hosted',
      value: t?.roomsCreated ?? 0,
      sub: t?.liveRoomsNow ? `${t.liveRoomsNow} live right now` : `+${today?.roomsCreated ?? 0} today`,
      color: '#00A88F',
    },
    {
      label: 'Players Engaged',
      value: t?.playersJoined ?? 0,
      sub: `+${today?.playersJoined ?? 0} today`,
      color: '#E85D75',
    },
    {
      label: 'Questions Answered',
      value: t?.answersSubmitted ?? 0,
      sub: `${t?.accuracyPct ?? 0}% accuracy`,
      color: '#F4A62A',
    },
    {
      label: 'Avg Players / Room',
      value: t?.avgPlayersPerSession ?? 0,
      sub: `${t?.gamesCompleted ?? 0} games finished`,
      color: '#101828',
    },
  ]

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#101828]">
      {/* Sticky Top Action Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-lg font-extrabold tracking-[-0.04em] text-[#101828]">
              aayah<span className="text-[#3B66F5]">play</span>
            </Link>
            <span className="rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#3B66F5] uppercase">
              {pitchView ? 'Pitch View' : 'Admin'}
            </span>
            {data && (
              <span
                className={`hidden items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold sm:inline-flex ${
                  data.source.posthogConnected
                    ? 'bg-[#DCFCE7] text-[#047857]'
                    : 'bg-[#FEF3C7] text-[#92400E]'
                }`}
              >
                {data.source.posthogConnected
                  ? 'All-Time PostHog + Live Redis'
                  : 'Live Redis Only'}
              </span>
            )}
            {t && t.liveRoomsNow > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#047857]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00A88F]" />
                {t.liveRoomsNow} live
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!pitchView && (
              <button
                type="button"
                onClick={() => setAutoRefresh(v => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  autoRefresh
                    ? 'border-[#00A88F] bg-[#DCFCE7]/60 text-[#047857]'
                    : 'border-[#E5E7EB] bg-white text-[#475467]'
                }`}
              >
                {autoRefresh ? 'Live 15s' : 'Paused'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void fetchStats()}
              disabled={loading}
              className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-bold text-[#101828] hover:border-[#3B66F5] disabled:opacity-50"
            >
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={() => setPitchView(v => !v)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                pitchView
                  ? 'border-[#3B66F5] bg-[#3B66F5] text-white'
                  : 'border-[#E5E7EB] bg-white text-[#101828] hover:border-[#3B66F5]'
              }`}
            >
              {pitchView ? 'Exit Pitch View' : 'Pitch View'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyPitch()}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#101828] hover:border-[#3B66F5]"
            >
              {copiedPitch ? 'Copied Summary!' : 'Copy Pitch Summary'}
            </button>
            {!pitchView && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="rounded-lg bg-[#101828] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1E293B]"
              >
                Export CSV
              </button>
            )}
            <ThemeToggle />
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-bold text-[#667085] hover:border-[#E85D75] hover:text-[#D92D20]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Heading */}
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
              {pitchView ? 'aayahplay Traction Overview' : 'Platform Analytics'}
            </h1>
            <p className="mt-1 text-xs text-[#5B6472] sm:text-sm">
              {data?.source.posthogSince
                ? `All-time data since ${new Date(`${data.source.posthogSince}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })} — merged with live Redis activity.`
                : pitchView
                  ? 'Live usage snapshot across Qur’an, Sahih Hadith, Sahabah & General Knowledge quizzes.'
                  : 'Real-time visitors, quiz sessions, engagement breakdowns, and activity feed stored in Redis.'}
            </p>
          </div>
          {data && (
            <p className="text-[11px] font-semibold text-[#667085] tabular-nums">
              Updated {new Date(data.generatedAt).toLocaleTimeString()}
            </p>
          )}
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FFF1F1] px-4 py-3 text-xs font-semibold text-[#B42318]">
            {error}
          </div>
        )}

        {data && !data.source.posthogConnected && !pitchView && !hideSourceBanner && (
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#FCD34D] bg-[#FEF3C7]/70 px-4 py-3.5 text-xs text-[#78350F]">
            <div className="max-w-3xl space-y-1">
              <p className="font-extrabold">
                Connect historical PostHog data from launch till now
              </p>
              <p className="leading-relaxed">
                {data.source.posthogError ? (
                  <>PostHog query error: <strong>{data.source.posthogError}</strong>. </>
                ) : (
                  <>Currently showing real-time Redis metrics only. To pull every historical visitor, session, and answer since launch, add these two environment variables to <code className="font-mono font-bold">.env.local</code> and Vercel:</>
                )}
              </p>
              <p className="font-mono text-[11px] font-bold">
                POSTHOG_PERSONAL_API_KEY=phx_... (with query:read scope) &nbsp;·&nbsp; POSTHOG_PROJECT_ID=12345
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHideSourceBanner(true)}
              className="shrink-0 rounded-lg border border-[#F59E0B]/40 bg-white/80 px-2.5 py-1 text-[11px] font-bold text-[#92400E] hover:bg-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 6 Headline KPI Cards */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {kpis.map(k => (
            <div
              key={k.label}
              className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: k.color }}
                />
                <span className="truncate text-[11px] font-bold text-[#667085]">
                  {k.label}
                </span>
              </div>
              <p className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] tabular-nums sm:text-3xl">
                {typeof k.value === 'number' ? k.value.toLocaleString() : k.value}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-[#047857] tabular-nums">
                {k.sub}
              </p>
            </div>
          ))}
        </section>

        {/* 14-Day Interactive Activity Chart */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold">Last 14 Days</h2>
              <p className="text-xs text-[#667085]">Daily platform activity (UTC)</p>
            </div>
            <div className="flex flex-wrap gap-1 rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] p-1">
              {METRIC_TABS.map(tab => {
                const active = metricTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMetricTab(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                      active
                        ? 'bg-white text-[#101828] shadow-sm'
                        : 'text-[#667085] hover:text-[#101828]'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-6 grid h-48 grid-cols-14 items-end gap-1.5 border-b border-[#E5E7EB] pb-0 sm:h-56 sm:gap-2.5">
            {dailySeries.map(d => {
              const val = d[metricTab]
              const pct = val > 0 ? Math.max(8, Math.round((val / maxDailyVal) * 100)) : 2
              return (
                <div
                  key={d.date}
                  className="group relative flex h-full flex-col items-center justify-end"
                  title={`${d.label}: ${val.toLocaleString()} ${activeTabMeta.label.toLowerCase()}`}
                >
                  <span className="mb-1 hidden text-[10px] font-bold text-[#475467] tabular-nums group-hover:block sm:block sm:opacity-0 sm:group-hover:opacity-100">
                    {val > 0 ? val : ''}
                  </span>
                  <div
                    className="w-full rounded-t-md transition-all duration-300"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: val > 0 ? activeTabMeta.color : '#E5E7EB',
                      opacity: val > 0 ? 0.92 : 0.45,
                    }}
                  />
                </div>
              )
            })}
          </div>
          <div className="mt-2 grid grid-cols-14 gap-1 text-center text-[9px] font-semibold text-[#667085] sm:text-[10px]">
            {dailySeries.map((d, idx) => (
              <span key={d.date} className={idx % 2 === 0 || idx === dailySeries.length - 1 ? 'truncate' : 'opacity-0 sm:opacity-100 truncate'}>
                {d.label.replace(/\s.*/, '') === d.label ? d.label : d.label.split(' ')[1]}
              </span>
            ))}
          </div>
        </section>

        {/* 3 Usage Breakdown Cards */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Top Quiz Modes */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="text-sm font-extrabold">Top Quiz Modes</h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              {t?.decksGenerated ?? 0} total decks generated
            </p>
            <div className="mt-4 space-y-2.5">
              {(data?.topModes ?? []).length === 0 ? (
                <p className="py-4 text-xs text-[#667085]">No decks generated yet.</p>
              ) : (
                (data?.topModes ?? []).slice(0, 6).map(item => (
                  <div key={item.key}>
                    <div className="mb-1 flex items-center justify-between text-xs font-bold">
                      <span className="truncate">{item.label}</span>
                      <span className="shrink-0 text-[#475467] tabular-nums">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F2F6]">
                      <div
                        className="h-full rounded-full bg-[#3B66F5]"
                        style={{ width: `${Math.max(4, item.pct)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Top Pages */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="text-sm font-extrabold">Top Pages Visited</h2>
            <p className="mt-0.5 text-xs text-[#667085]">Across all visitors</p>
            <div className="mt-4 space-y-2.5">
              {(data?.topPages ?? []).length === 0 ? (
                <p className="py-4 text-xs text-[#667085]">No page views recorded yet.</p>
              ) : (
                (data?.topPages ?? []).slice(0, 6).map(item => (
                  <div key={item.key}>
                    <div className="mb-1 flex items-center justify-between text-xs font-bold">
                      <span className="truncate">{item.label}</span>
                      <span className="shrink-0 text-[#475467] tabular-nums">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F2F6]">
                      <div
                        className="h-full rounded-full bg-[#7C5CFA]"
                        style={{ width: `${Math.max(4, item.pct)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Match Formats & Engagement */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="text-sm font-extrabold">Formats &amp; Engagement</h2>
            <p className="mt-0.5 text-xs text-[#667085]">How rooms play together</p>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#FAF9F6] p-2.5">
                <p className="text-lg font-extrabold text-[#00A88F] tabular-nums">
                  {t?.gamesCompleted ?? 0}
                </p>
                <p className="text-[10px] font-bold text-[#667085]">Completed</p>
              </div>
              <div className="rounded-xl bg-[#FAF9F6] p-2.5">
                <p className="text-lg font-extrabold text-[#3B66F5] tabular-nums">
                  {t?.chatMessages ?? 0}
                </p>
                <p className="text-[10px] font-bold text-[#667085]">Chat Msgs</p>
              </div>
              <div className="rounded-xl bg-[#FAF9F6] p-2.5">
                <p className="text-lg font-extrabold text-[#E85D75] tabular-nums">
                  {t?.reactionsSent ?? 0}
                </p>
                <p className="text-[10px] font-bold text-[#667085]">Reactions</p>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {(data?.formats ?? []).length === 0 ? (
                <p className="text-xs text-[#667085]">No rooms hosted yet.</p>
              ) : (
                (data?.formats ?? []).map(f => (
                  <div key={f.key} className="flex items-center justify-between text-xs font-bold">
                    <span>{f.label}</span>
                    <span className="rounded-full bg-[#F1F2F6] px-2 py-0.5 text-[#475467] tabular-nums">
                      {f.count} ({f.pct}%)
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Recent Sessions Table */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold">Recent Sessions</h2>
              <p className="text-xs text-[#667085]">Latest live and completed rooms</p>
            </div>
            <span className="rounded-full bg-[#F1F2F6] px-2.5 py-0.5 text-[11px] font-bold text-[#475467] tabular-nums">
              {(data?.recentSessions ?? []).length} shown
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[10px] font-bold tracking-wider text-[#667085] uppercase">
                  <th className="pb-2.5 pr-3">Code</th>
                  <th className="pb-2.5 pr-3">Quiz Title</th>
                  <th className="pb-2.5 pr-3">Format</th>
                  <th className="pb-2.5 pr-3">Players</th>
                  <th className="pb-2.5 pr-3">Answers</th>
                  <th className="pb-2.5 pr-3">Q&apos;s</th>
                  <th className="pb-2.5 pr-3">When</th>
                  <th className="pb-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {(data?.recentSessions ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-[#667085]">
                      No sessions recorded yet — host a game to see live stats populate here.
                    </td>
                  </tr>
                ) : (
                  (data?.recentSessions ?? []).slice(0, pitchView ? 10 : 25).map(s => (
                    <tr key={`${s.code}-${s.createdAt}`} className="font-medium">
                      <td className="py-3 pr-3 font-mono font-bold text-[#3B66F5] tabular-nums">
                        {s.code}
                      </td>
                      <td className="py-3 pr-3 font-bold text-[#101828] max-w-[220px] truncate">
                        {s.title}
                      </td>
                      <td className="py-3 pr-3 text-[#475467]">{s.format}</td>
                      <td className="py-3 pr-3 font-bold tabular-nums">{s.playersJoined}</td>
                      <td className="py-3 pr-3 tabular-nums">{s.answersSubmitted}</td>
                      <td className="py-3 pr-3 tabular-nums">{s.questionCount}</td>
                      <td className="py-3 pr-3 text-[#667085] tabular-nums">
                        {formatRelative(s.createdAt)}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            s.status === 'live'
                              ? 'bg-[#DCFCE7] text-[#047857]'
                              : s.status === 'completed'
                                ? 'bg-[#EEF4FF] text-[#3B66F5]'
                                : 'bg-[#F1F2F6] text-[#667085]'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Live Activity Feed (hidden in Pitch View) */}
        {!pitchView && (
          <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-extrabold">Live Activity Feed</h2>
              <span className="text-[11px] font-semibold text-[#667085]">Latest 25 events</span>
            </div>
            {(data?.recentEvents ?? []).length === 0 ? (
              <p className="py-4 text-xs text-[#667085]">No events recorded yet.</p>
            ) : (
              <ul className="divide-y divide-[#E5E7EB]">
                {(data?.recentEvents ?? []).slice(0, 25).map(ev => {
                  const dot =
                    ev.type === 'room_created'
                      ? '#00A88F'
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
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: dot }}
                        />
                        <span className="font-bold text-[#101828]">{ev.label}</span>
                        <span className="truncate text-[#667085]">{ev.detail}</span>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-[#8C94A2] tabular-nums">
                        {formatRelative(ev.at)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
