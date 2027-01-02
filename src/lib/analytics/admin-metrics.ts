import {
  type AdminDateRange,
  fetchPostHogHistoricalMetrics,
  getAdminDateRangeLabel,
} from '@/lib/analytics/posthog-query'
import { getStore } from '@/lib/game/store'

export type RecentSessionEntry = {
  code: string
  title: string
  format: string
  questionCount: number
  playersJoined: number
  answersSubmitted: number
  createdAt: number
  status: 'live' | 'scheduled' | 'completed' | 'ended'
  scheduledFor?: number
  rsvpCount?: number
}

export type RecentEventEntry = {
  id: string
  type:
    | 'visit'
    | 'room_created'
    | 'player_joined'
    | 'rsvp'
    | 'answer'
    | 'game_finished'
    | 'deck_generated'
  label: string
  detail: string
  at: number
}

export type DailyMetricPoint = {
  date: string
  label: string
  visitors: number
  pageViews: number
  roomsCreated: number
  playersJoined: number
  answersSubmitted: number
}

export type BreakdownItem = {
  key: string
  label: string
  count: number
  pct: number
}

export type AdminDashboardData = {
  generatedAt: number
  range: AdminDateRange
  rangeLabel: string
  source: {
    posthogConfigured: boolean
    posthogConnected: boolean
    posthogSince: string | null
    posthogError: string | null
  }
  totals: {
    uniqueVisitors: number
    pageViews: number
    roomsCreated: number
    playersJoined: number
    answersSubmitted: number
    correctAnswers: number
    accuracyPct: number
    gamesCompleted: number
    decksGenerated: number
    chatMessages: number
    reactionsSent: number
    avgPlayersPerSession: number
    liveRoomsNow: number
    scheduledRoomsNow: number
    totalScheduledRsvps: number
  }
  today: {
    date: string
    visitors: number
    pageViews: number
    roomsCreated: number
    playersJoined: number
    answersSubmitted: number
  }
  daily: DailyMetricPoint[]
  topPages: BreakdownItem[]
  topModes: BreakdownItem[]
  topCategories: BreakdownItem[]
  topCountries: BreakdownItem[]
  formats: BreakdownItem[]
  recentSessions: RecentSessionEntry[]
  recentEvents: RecentEventEntry[]
}

const KEYS = {
  totals: 'stats:totals',
  visitors: 'stats:visitors',
  pages: 'stats:pages',
  modes: 'stats:modes',
  categories: 'stats:categories',
  countries: 'stats:countries',
  visitorCountry: 'stats:visitor_country',
  formats: 'stats:formats',
  recentSessions: 'stats:recent_sessions',
  recentEvents: 'stats:recent_events',
  daily: (date: string) => `stats:daily:${date}`,
  dailyVisitors: (date: string) => `stats:daily_visitors:${date}`,
  dailyCountries: (date: string) => `stats:daily_countries:${date}`,
}

const MAX_RECENT_SESSIONS = 40
const MAX_RECENT_EVENTS = 50
const DAILY_SERIES_DAYS = 14
const STALE_SESSION_MS = 24 * 60 * 60 * 1000

async function closeStaleRoomInStore(
  r: ReturnType<typeof getStore>,
  code: string,
  room: { questions?: unknown[]; [key: string]: unknown }
): Promise<void> {
  const k = `game:${code}`
  const questionCount = Array.isArray(room.questions) ? room.questions.length : 20
  const boundedCount = Math.max(0, Math.min(questionCount, 50))
  const keysToDelete = [
    `${k}:names`,
    `${k}:avatars`,
    `${k}:teams`,
    `${k}:scores`,
    `${k}:prevScores`,
    `${k}:streaks`,
    `${k}:bestStreaks`,
    `${k}:correctCount`,
    `${k}:totalTimeMs`,
    `${k}:answeredCount`,
    `${k}:lastSeen`,
    `${k}:kicked`,
    `${k}:rsvp`,
  ]
  for (let i = 0; i < boundedCount; i += 1) {
    keysToDelete.push(`${k}:a${i}`, `${k}:pts${i}`, `${k}:times${i}`, `${k}:typed${i}`)
  }
  await r.del(...keysToDelete)
  await r.set(k, { ...room, closed: true, reactions: [] }, { ex: 60 })
}

function todayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10)
}

function normalizeCountryCode(raw?: string | null): string | null {
  const cc = String(raw ?? '').trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(cc) || cc === 'XX' || cc === 'T1' || cc === 'ZZ') return null
  return cc
}

let regionDisplayNames: Intl.DisplayNames | null | undefined

function getCountryDisplayName(code: string): string {
  const cc = code.toUpperCase()
  if (regionDisplayNames === undefined) {
    try {
      regionDisplayNames = new Intl.DisplayNames(['en'], { type: 'region' })
    } catch {
      regionDisplayNames = null
    }
  }
  if (regionDisplayNames) {
    try {
      return regionDisplayNames.of(cc) ?? cc
    } catch {
      return cc
    }
  }
  return cc
}

function normalizePath(rawPath: string): string {
  const cleaned = String(rawPath || '/').split('?')[0].split('#')[0].trim()
  if (!cleaned.startsWith('/')) return '/'
  if (cleaned.startsWith('/play/')) return '/play/[code]'
  return cleaned.slice(0, 80) || '/'
}

function formatLabelFromSettings(maxPlayers: number, teamMode: boolean): string {
  if (maxPlayers === 2) return '1v1'
  if (maxPlayers === 4 && teamMode) return '2v2'
  if (maxPlayers === 6 && teamMode) return '3v3'
  if (maxPlayers === 8 && teamMode) return '4v4'
  return teamMode ? 'Teams' : 'Open'
}

const MODE_DISPLAY_LABELS: Record<string, string> = {
  mixed: 'Mixed (All 14)',
  'multi-icon': 'Multi-Icon Combo',
  'ayah-clue': 'Ayah & Meaning',
  'audio-guess': 'Audio Recitation',
  'fill-blank': 'Fill in the Blank',
  'next-ayah': 'Next Ayah',
  'makki-madani': 'Makki vs Madani',
  'prophet-story': 'Prophet Story',
  'order-number': 'Surah Order',
  'odd-one-out': 'Odd One Out',
  'verse-count': 'Count & Meaning',
  'type-answer': 'Type Answer',
  hadith: 'Hadith & Evidence',
  sahabah: 'Sahabah Studies',
  general: 'General Quiz',
}

async function appendEvent(event: Omit<RecentEventEntry, 'id' | 'at'>): Promise<void> {
  const r = getStore()
  const existing = (await r.get<RecentEventEntry[]>(KEYS.recentEvents)) ?? []
  const entry: RecentEventEntry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    at: Date.now(),
    ...event,
  }
  const next = [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, MAX_RECENT_EVENTS)
  await r.set(KEYS.recentEvents, next)
}

export async function recordPageView(
  rawPath: string,
  rawVisitorId: string,
  rawCountryCode?: string | null
): Promise<void> {
  try {
    const path = normalizePath(rawPath)
    if (path.startsWith('/admin') || path.startsWith('/api')) return
    const visitorId = String(rawVisitorId ?? '').trim().slice(0, 64)
    const countryCode = normalizeCountryCode(rawCountryCode)
    const today = todayKey()
    const r = getStore()

    const ops: Promise<unknown>[] = [
      r.hincrby(KEYS.totals, 'pageViews', 1),
      r.hincrby(KEYS.pages, path, 1),
      r.hincrby(KEYS.daily(today), 'pageViews', 1),
    ]

    if (visitorId) {
      const isNewDailyVisitorPromise = r.hsetnx(KEYS.dailyVisitors(today), visitorId, '1')
      const isNewVisitorCountryPromise = countryCode
        ? r.hsetnx(KEYS.visitorCountry, visitorId, countryCode)
        : Promise.resolve(0)
      ops.push(r.hsetnx(KEYS.visitors, visitorId, today))
      ops.push(isNewDailyVisitorPromise)
      ops.push(isNewVisitorCountryPromise)
      await Promise.all(ops)

      if (countryCode) {
        const [isNewDaily, isNewAllTimeCountry] = await Promise.all([
          isNewDailyVisitorPromise,
          isNewVisitorCountryPromise,
        ])
        const countryOps: Promise<unknown>[] = []
        if (isNewAllTimeCountry === 1) {
          countryOps.push(r.hincrby(KEYS.countries, countryCode, 1))
        }
        if (isNewDaily === 1) {
          countryOps.push(r.hincrby(KEYS.dailyCountries(today), countryCode, 1))
        }
        if (countryOps.length > 0) await Promise.all(countryOps)
      }
    } else {
      if (countryCode) {
        ops.push(r.hincrby(KEYS.countries, countryCode, 1))
        ops.push(r.hincrby(KEYS.dailyCountries(today), countryCode, 1))
      }
      await Promise.all(ops)
    }

    if (path === '/' || path === '/create' || path === '/join' || path === '/play/[code]') {
      const nice =
        path === '/'
          ? 'Home'
          : path === '/create'
            ? 'Host a Quiz'
            : path === '/join'
              ? 'Join Page'
              : 'Live Game Room'
      await appendEvent({
        type: 'visit',
        label: `Visited ${nice}`,
        detail: path,
      })
    }
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordRoomCreated(info: {
  code: string
  title: string
  questionCount: number
  maxPlayers: number
  teamMode: boolean
  teamCount: number
  scheduledFor?: number
}): Promise<void> {
  try {
    const today = todayKey()
    const r = getStore()
    const format = formatLabelFromSettings(info.maxPlayers, info.teamMode)
    const isScheduledLocked =
      typeof info.scheduledFor === 'number' &&
      Number.isFinite(info.scheduledFor) &&
      info.scheduledFor > Date.now() + 15 * 60 * 1000

    await Promise.all([
      r.hincrby(KEYS.totals, 'roomsCreated', 1),
      r.hincrby(KEYS.daily(today), 'roomsCreated', 1),
      r.hincrby(KEYS.formats, format, 1),
    ])

    const existing = (await r.get<RecentSessionEntry[]>(KEYS.recentSessions)) ?? []
    const entry: RecentSessionEntry = {
      code: info.code,
      title: info.title.slice(0, 80),
      format: info.teamMode ? `${format} (${info.teamCount}T)` : format,
      questionCount: info.questionCount,
      playersJoined: 0,
      answersSubmitted: 0,
      createdAt: Date.now(),
      status: isScheduledLocked ? 'scheduled' : 'live',
      ...(typeof info.scheduledFor === 'number' ? { scheduledFor: info.scheduledFor, rsvpCount: 0 } : {}),
    }
    const next = [entry, ...(Array.isArray(existing) ? existing.filter(s => s.code !== info.code) : [])].slice(
      0,
      MAX_RECENT_SESSIONS
    )
    await r.set(KEYS.recentSessions, next)

    await appendEvent({
      type: 'room_created',
      label: isScheduledLocked ? `Room ${info.code} scheduled` : `Room ${info.code} created`,
      detail: isScheduledLocked && info.scheduledFor
        ? `${info.title} · ${format} · ${info.questionCount}Q · ${new Date(info.scheduledFor).toUTCString().slice(0, 22)} UTC`
        : `${info.title} · ${format} · ${info.questionCount}Q`,
    })
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordRsvpUpdated(info: {
  code: string
  name: string
  rsvpCount: number
  isUpdate?: boolean
}): Promise<void> {
  try {
    const r = getStore()
    const existing = (await r.get<RecentSessionEntry[]>(KEYS.recentSessions)) ?? []
    if (Array.isArray(existing)) {
      let changed = false
      const next = existing.map(s => {
        if (s.code === info.code) {
          changed = true
          return { ...s, rsvpCount: info.rsvpCount }
        }
        return s
      })
      if (changed) await r.set(KEYS.recentSessions, next)
    }

    if (!info.isUpdate && info.name) {
      await appendEvent({
        type: 'rsvp',
        label: `${info.name} reserved spot for room ${info.code}`,
        detail: `${info.rsvpCount} ${info.rsvpCount === 1 ? 'player' : 'players'} registered`,
      })
    }
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordPlayerJoined(info: {
  code: string
  name: string
  roomSize: number
}): Promise<void> {
  try {
    const today = todayKey()
    const r = getStore()

    await Promise.all([
      r.hincrby(KEYS.totals, 'playersJoined', 1),
      r.hincrby(KEYS.daily(today), 'playersJoined', 1),
    ])

    const existing = (await r.get<RecentSessionEntry[]>(KEYS.recentSessions)) ?? []
    if (Array.isArray(existing)) {
      let changed = false
      const next = existing.map(s => {
        if (s.code === info.code) {
          changed = true
          return { ...s, playersJoined: Math.max(s.playersJoined + 1, info.roomSize) }
        }
        return s
      })
      if (changed) await r.set(KEYS.recentSessions, next)
    }

    await appendEvent({
      type: 'player_joined',
      label: `${info.name} joined room ${info.code}`,
      detail: `${info.roomSize} ${info.roomSize === 1 ? 'player' : 'players'} in lobby`,
    })
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordAnswerSubmitted(info: {
  code: string
  correct: boolean
  quizType: string
}): Promise<void> {
  try {
    const today = todayKey()
    const r = getStore()

    const ops: Promise<unknown>[] = [
      r.hincrby(KEYS.totals, 'answersSubmitted', 1),
      r.hincrby(KEYS.daily(today), 'answersSubmitted', 1),
    ]
    if (info.correct) {
      ops.push(r.hincrby(KEYS.totals, 'correctAnswers', 1))
    }
    await Promise.all(ops)

    const existing = (await r.get<RecentSessionEntry[]>(KEYS.recentSessions)) ?? []
    if (Array.isArray(existing)) {
      let changed = false
      const next = existing.map(s => {
        if (s.code === info.code) {
          changed = true
          return { ...s, answersSubmitted: s.answersSubmitted + 1 }
        }
        return s
      })
      if (changed) await r.set(KEYS.recentSessions, next)
    }
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordDeckGenerated(info: {
  mode: string
  category: string
  count: number
}): Promise<void> {
  try {
    const r = getStore()
    await Promise.all([
      r.hincrby(KEYS.totals, 'decksGenerated', 1),
      r.hincrby(KEYS.modes, info.mode || 'mixed', 1),
      r.hincrby(KEYS.categories, info.category || 'all', 1),
    ])
    await appendEvent({
      type: 'deck_generated',
      label: `Generated ${info.count}Q deck`,
      detail: `${MODE_DISPLAY_LABELS[info.mode] ?? info.mode} · ${info.category}`,
    })
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordChatOrReaction(kind: 'chat' | 'react'): Promise<void> {
  try {
    const r = getStore()
    await r.hincrby(KEYS.totals, kind === 'chat' ? 'chatMessages' : 'reactionsSent', 1)
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordGameFinished(code: string): Promise<void> {
  try {
    const r = getStore()
    await r.hincrby(KEYS.totals, 'gamesCompleted', 1)

    const existing = (await r.get<RecentSessionEntry[]>(KEYS.recentSessions)) ?? []
    if (Array.isArray(existing)) {
      let changed = false
      const next = existing.map(s => {
        if (s.code === code) {
          changed = true
          return { ...s, status: 'completed' as const }
        }
        return s
      })
      if (changed) await r.set(KEYS.recentSessions, next)
    }

    await appendEvent({
      type: 'game_finished',
      label: `Room ${code} completed`,
      detail: 'Final winners revealed',
    })
  } catch {
    // Non-blocking telemetry
  }
}

export async function recordRoomClosed(
  code: string,
  opts?: { endedByAdmin?: boolean }
): Promise<void> {
  try {
    const r = getStore()
    const existing = (await r.get<RecentSessionEntry[]>(KEYS.recentSessions)) ?? []
    if (Array.isArray(existing)) {
      let changed = false
      const next = existing.map(s => {
        if (s.code === code && s.status !== 'completed') {
          changed = true
          return { ...s, status: 'ended' as const }
        }
        return s
      })
      if (changed) await r.set(KEYS.recentSessions, next)
    }

    if (opts?.endedByAdmin) {
      await appendEvent({
        type: 'game_finished',
        label: `Room ${code} ended by admin`,
        detail: 'Closed from admin panel',
      })
    }
  } catch {
    // Non-blocking telemetry
  }
}

function toBreakdown(
  raw: Record<string, string> | null,
  labelMap?: Record<string, string>,
  limit = 10
): BreakdownItem[] {
  if (!raw) return []
  const items = Object.entries(raw)
    .map(([key, val]) => ({
      key,
      label: labelMap?.[key] ?? key,
      count: Math.max(0, Number(val) || 0),
    }))
    .filter(item => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
  const total = items.reduce((acc, i) => acc + i.count, 0)
  return items.map(item => ({
    ...item,
    pct: total > 0 ? Math.round((item.count / total) * 100) : 0,
  }))
}

export async function getAdminDashboardData(
  range: AdminDateRange = '14d'
): Promise<AdminDashboardData> {
  const r = getStore()
  const now = Date.now()
  const today = new Date(now).toISOString().slice(0, 10)
  const yesterday = new Date(now - 86_400_000).toISOString().slice(0, 10)

  const [
    totalsRaw,
    uniqueVisitors,
    pagesRaw,
    modesRaw,
    categoriesRaw,
    countriesRaw,
    formatsRaw,
    recentSessionsRaw,
    recentEventsRaw,
    posthogRes,
  ] = await Promise.all([
    r.hgetall<Record<string, string>>(KEYS.totals),
    r.hlen(KEYS.visitors),
    r.hgetall<Record<string, string>>(KEYS.pages),
    r.hgetall<Record<string, string>>(KEYS.modes),
    r.hgetall<Record<string, string>>(KEYS.categories),
    r.hgetall<Record<string, string>>(KEYS.countries),
    r.hgetall<Record<string, string>>(KEYS.formats),
    r.get<RecentSessionEntry[]>(KEYS.recentSessions),
    r.get<RecentEventEntry[]>(KEYS.recentEvents),
    fetchPostHogHistoricalMetrics(range),
  ])

  const ph = posthogRes.ok ? posthogRes.data : null

  // Build exact UTC date list for the requested range
  let dates: string[] = []
  if (range === 'today') {
    dates = [today]
  } else if (range === 'yesterday') {
    dates = [yesterday]
  } else if (range === 'all') {
    const dateSet = new Set<string>()
    for (let i = 29; i >= 0; i -= 1) {
      dateSet.add(new Date(now - i * 86_400_000).toISOString().slice(0, 10))
    }
    if (ph) {
      for (const d of Object.keys(ph.daily)) dateSet.add(d)
    }
    dates = Array.from(dateSet).sort()
  } else {
    const count =
      range === '7d' ? 7 : range === '14d' ? DAILY_SERIES_DAYS : range === '30d' ? 30 : 90
    for (let i = count - 1; i >= 0; i -= 1) {
      dates.push(new Date(now - i * 86_400_000).toISOString().slice(0, 10))
    }
  }

  const includeDailyCountries = dates.length <= 31
  const dailyResultsWithCountries = await Promise.all(
    dates.map(async date => {
      const [hash, visitorsCount, dayCountries] = await Promise.all([
        r.hgetall<Record<string, string>>(KEYS.daily(date)),
        r.hlen(KEYS.dailyVisitors(date)),
        includeDailyCountries
          ? r.hgetall<Record<string, string>>(KEYS.dailyCountries(date))
          : Promise.resolve(null),
      ])
      const phPt = ph?.daily[date]
      const dObj = new Date(`${date}T00:00:00Z`)
      const label = dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
      return {
        point: {
          date,
          label,
          visitors: Math.max(visitorsCount, phPt?.visitors ?? 0),
          pageViews: Math.max(Number(hash?.pageViews ?? 0) || 0, phPt?.pageViews ?? 0),
          roomsCreated: Math.max(Number(hash?.roomsCreated ?? 0) || 0, phPt?.roomsCreated ?? 0),
          playersJoined: Math.max(Number(hash?.playersJoined ?? 0) || 0, phPt?.playersJoined ?? 0),
          answersSubmitted: Math.max(Number(hash?.answersSubmitted ?? 0) || 0, phPt?.answersSubmitted ?? 0),
        },
        dayCountries,
      }
    })
  )
  const dailyResults = dailyResultsWithCountries.map(d => d.point)

  const recentSessionsInput = Array.isArray(recentSessionsRaw) ? recentSessionsRaw : []
  let sessionsChanged = false
  const autoEndedCodes: string[] = []
  // Check live & scheduled status for ALL active/scheduled sessions; auto-end any >24h old
  const checkedSessions = await Promise.all(
    recentSessionsInput.map(async s => {
      if (s.status !== 'live' && s.status !== 'scheduled') return s
      const room = await r.get<{
        closed?: boolean
        phase?: string
        scheduledFor?: number
        lobbyOpenEarly?: boolean
        questions?: unknown[]
        [key: string]: unknown
      }>(`game:${s.code}`)
      const scheduledFor =
        typeof room?.scheduledFor === 'number' && Number.isFinite(room.scheduledFor)
          ? room.scheduledFor
          : typeof s.scheduledFor === 'number' && Number.isFinite(s.scheduledFor)
            ? s.scheduledFor
            : undefined
      const refStart = scheduledFor ?? s.createdAt

      if (room?.phase === 'finished') {
        sessionsChanged = true
        return { ...s, status: 'completed' as const }
      }
      if (!room || room.closed) {
        sessionsChanged = true
        return { ...s, status: 'ended' as const }
      }
      if (now - refStart > STALE_SESSION_MS) {
        await closeStaleRoomInStore(r, s.code, room)
        sessionsChanged = true
        autoEndedCodes.push(s.code)
        return {
          ...s,
          status: 'ended' as const,
          ...(scheduledFor ? { scheduledFor } : {}),
        }
      }
      if (scheduledFor !== undefined) {
        const [rsvpCount, liveLobbyCount] = await Promise.all([
          r.hlen(`game:${s.code}:rsvp`),
          r.hlen(`game:${s.code}:names`),
        ])
        const lobbyOpensAt = scheduledFor - 15 * 60 * 1000
        const isLockedScheduled =
          (room.phase ?? 'lobby') === 'lobby' && !room.lobbyOpenEarly && now < lobbyOpensAt
        const nextStatus = isLockedScheduled ? ('scheduled' as const) : ('live' as const)
        const nextPlayers = Math.max(s.playersJoined, liveLobbyCount)
        if (
          nextStatus !== s.status ||
          scheduledFor !== s.scheduledFor ||
          rsvpCount !== s.rsvpCount ||
          nextPlayers !== s.playersJoined
        ) {
          sessionsChanged = true
        }
        return {
          ...s,
          status: nextStatus,
          scheduledFor,
          rsvpCount,
          playersJoined: nextPlayers,
        }
      }
      return s
    })
  )

  if (sessionsChanged) {
    await r.set(KEYS.recentSessions, checkedSessions)
  }

  let recentEventsList = Array.isArray(recentEventsRaw) ? recentEventsRaw : []
  if (autoEndedCodes.length > 0) {
    for (const code of autoEndedCodes) {
      await appendEvent({
        type: 'game_finished',
        label: `Room ${code} auto-ended`,
        detail: 'Exceeded 24h active limit',
      })
    }
    const refreshedEvents = await r.get<RecentEventEntry[]>(KEYS.recentEvents)
    if (Array.isArray(refreshedEvents)) {
      recentEventsList = refreshedEvents
    }
  }

  const liveRoomsNow = checkedSessions.filter(s => s.status === 'live').length
  const scheduledRoomsNow = checkedSessions.filter(s => s.status === 'scheduled').length
  const totalScheduledRsvps = checkedSessions
    .filter(s => s.status === 'scheduled' || (s.status === 'live' && Boolean(s.scheduledFor)))
    .reduce((acc, s) => acc + (s.rsvpCount ?? 0), 0)

  // Today snapshot for sub-labels
  const [todayHash, todayVisitorsCount] = await Promise.all([
    r.hgetall<Record<string, string>>(KEYS.daily(today)),
    r.hlen(KEYS.dailyVisitors(today)),
  ])
  const phToday = ph?.daily[today]
  const todayStats = {
    date: today,
    visitors: Math.max(todayVisitorsCount, phToday?.visitors ?? 0),
    pageViews: Math.max(Number(todayHash?.pageViews ?? 0) || 0, phToday?.pageViews ?? 0),
    roomsCreated: Math.max(Number(todayHash?.roomsCreated ?? 0) || 0, phToday?.roomsCreated ?? 0),
    playersJoined: Math.max(Number(todayHash?.playersJoined ?? 0) || 0, phToday?.playersJoined ?? 0),
    answersSubmitted: Math.max(Number(todayHash?.answersSubmitted ?? 0) || 0, phToday?.answersSubmitted ?? 0),
  }

  // Range-scoped vs All-time totals
  const allTimeUniqueVisitors = Math.max(uniqueVisitors, ph?.totals.uniqueVisitors ?? 0)
  const allTimePageViews = Math.max(Number(totalsRaw?.pageViews ?? 0) || 0, ph?.totals.pageViews ?? 0)
  const allTimeRoomsCreated = Math.max(Number(totalsRaw?.roomsCreated ?? 0) || 0, ph?.totals.roomsCreated ?? 0)
  const allTimePlayersJoined = Math.max(Number(totalsRaw?.playersJoined ?? 0) || 0, ph?.totals.playersJoined ?? 0)
  const allTimeAnswersSubmitted = Math.max(Number(totalsRaw?.answersSubmitted ?? 0) || 0, ph?.totals.answersSubmitted ?? 0)
  const allTimeCorrectAnswers = Math.max(Number(totalsRaw?.correctAnswers ?? 0) || 0, ph?.totals.correctAnswers ?? 0)
  const allTimeGamesCompleted = Math.max(Number(totalsRaw?.gamesCompleted ?? 0) || 0, ph?.totals.gamesCompleted ?? 0)
  const allTimeDecksGenerated = Math.max(Number(totalsRaw?.decksGenerated ?? 0) || 0, ph?.totals.decksGenerated ?? 0)
  const allTimeChatMessages = Math.max(Number(totalsRaw?.chatMessages ?? 0) || 0, ph?.totals.chatMessages ?? 0)
  const allTimeReactionsSent = Math.max(Number(totalsRaw?.reactionsSent ?? 0) || 0, ph?.totals.reactionsSent ?? 0)

  const sumDaily = (key: 'visitors' | 'pageViews' | 'roomsCreated' | 'playersJoined' | 'answersSubmitted') =>
    dailyResults.reduce((acc, d) => acc + d[key], 0)

  const isAll = range === 'all'
  const mergedUniqueVisitors = isAll
    ? allTimeUniqueVisitors
    : Math.max(ph?.rangeTotals.uniqueVisitors ?? 0, dailyResults.length === 1 ? dailyResults[0].visitors : Math.max(0, ...dailyResults.map(d => d.visitors)))
  const pageViews = isAll
    ? allTimePageViews
    : Math.max(sumDaily('pageViews'), ph?.rangeTotals.pageViews ?? 0)
  const roomsCreated = isAll
    ? allTimeRoomsCreated
    : Math.max(sumDaily('roomsCreated'), ph?.rangeTotals.roomsCreated ?? 0)
  const playersJoined = isAll
    ? allTimePlayersJoined
    : Math.max(sumDaily('playersJoined'), ph?.rangeTotals.playersJoined ?? 0)
  const answersSubmitted = isAll
    ? allTimeAnswersSubmitted
    : Math.max(sumDaily('answersSubmitted'), ph?.rangeTotals.answersSubmitted ?? 0)
  const correctAnswers = isAll ? allTimeCorrectAnswers : (ph?.rangeTotals.correctAnswers ?? 0)
  const gamesCompleted = isAll ? allTimeGamesCompleted : (ph?.rangeTotals.gamesCompleted ?? 0)
  const decksGenerated = isAll ? allTimeDecksGenerated : (ph?.rangeTotals.decksGenerated ?? 0)
  const chatMessages = isAll ? allTimeChatMessages : (ph?.rangeTotals.chatMessages ?? 0)
  const reactionsSent = isAll ? allTimeReactionsSent : (ph?.rangeTotals.reactionsSent ?? 0)

  const mergedPagesRaw: Record<string, string> = {}
  if (isAll || !ph) {
    for (const [k, v] of Object.entries(pagesRaw ?? {})) {
      mergedPagesRaw[k] = String(Number(v) || 0)
    }
  }
  if (ph) {
    for (const [k, v] of Object.entries(ph.topPages)) {
      mergedPagesRaw[k] = String(Math.max(Number(mergedPagesRaw[k] ?? 0), v))
    }
  }

  const mergedModesRaw: Record<string, string> = {}
  if (isAll || !ph) {
    for (const [k, v] of Object.entries(modesRaw ?? {})) {
      mergedModesRaw[k] = String(Number(v) || 0)
    }
  }
  if (ph) {
    for (const [k, v] of Object.entries(ph.topModes)) {
      mergedModesRaw[k] = String(Math.max(Number(mergedModesRaw[k] ?? 0), v))
    }
  }

  const mergedCountriesRaw: Record<string, string> = {}
  if (includeDailyCountries) {
    for (const d of dailyResultsWithCountries) {
      if (!d.dayCountries) continue
      for (const [k, v] of Object.entries(d.dayCountries)) {
        const cc = normalizeCountryCode(k)
        if (!cc) continue
        mergedCountriesRaw[cc] = String((Number(mergedCountriesRaw[cc] ?? 0) || 0) + (Number(v) || 0))
      }
    }
    if (Object.keys(mergedCountriesRaw).length === 0 && !ph) {
      for (const [k, v] of Object.entries(countriesRaw ?? {})) {
        const cc = normalizeCountryCode(k)
        if (!cc) continue
        mergedCountriesRaw[cc] = String(Number(v) || 0)
      }
    }
  } else {
    for (const [k, v] of Object.entries(countriesRaw ?? {})) {
      const cc = normalizeCountryCode(k)
      if (!cc) continue
      mergedCountriesRaw[cc] = String(Number(v) || 0)
    }
  }
  if (ph) {
    for (const [k, v] of Object.entries(ph.topCountries)) {
      const cc = normalizeCountryCode(k)
      if (!cc) continue
      mergedCountriesRaw[cc] = String(Math.max(Number(mergedCountriesRaw[cc] ?? 0) || 0, v))
    }
  }

  return {
    generatedAt: now,
    range,
    rangeLabel: getAdminDateRangeLabel(range),
    source: {
      posthogConfigured: posthogRes.ok ? true : posthogRes.configured,
      posthogConnected: posthogRes.ok,
      posthogSince: ph?.since ?? null,
      posthogError: posthogRes.ok ? null : posthogRes.error,
    },
    totals: {
      uniqueVisitors: mergedUniqueVisitors,
      pageViews,
      roomsCreated,
      playersJoined,
      answersSubmitted,
      correctAnswers,
      accuracyPct:
        answersSubmitted > 0 && correctAnswers > 0
          ? Math.round((correctAnswers / answersSubmitted) * 100)
          : isAll
            ? allTimeAnswersSubmitted > 0
              ? Math.round((allTimeCorrectAnswers / allTimeAnswersSubmitted) * 100)
              : 0
            : 0,
      gamesCompleted,
      decksGenerated,
      chatMessages,
      reactionsSent,
      avgPlayersPerSession: roomsCreated > 0 ? Number((playersJoined / roomsCreated).toFixed(1)) : 0,
      liveRoomsNow,
      scheduledRoomsNow,
      totalScheduledRsvps,
    },
    today: todayStats,
    daily: dailyResults,
    topPages: toBreakdown(mergedPagesRaw, {
      '/': 'Home',
      '/create': 'Host a Quiz',
      '/join': 'Join Game',
      '/play/[code]': 'Live Game Room',
      '/how-to-play': 'How to Play',
      '/about': 'About',
      '/privacy': 'Privacy',
    }),
    topModes: toBreakdown(mergedModesRaw, MODE_DISPLAY_LABELS),
    topCategories: toBreakdown(categoriesRaw),
    topCountries: toBreakdown(mergedCountriesRaw, undefined, 12).map(item => ({
      ...item,
      label: getCountryDisplayName(item.key),
    })),
    formats: toBreakdown(formatsRaw, undefined, 8),
    recentSessions: checkedSessions,
    recentEvents: recentEventsList,
  }
}
