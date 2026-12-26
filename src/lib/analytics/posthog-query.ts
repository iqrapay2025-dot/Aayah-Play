export type AdminDateRange =
  | 'today'
  | 'yesterday'
  | '7d'
  | '14d'
  | '30d'
  | '90d'
  | 'all'

export const ADMIN_DATE_RANGES: { id: AdminDateRange; label: string; shortLabel: string }[] = [
  { id: 'today', label: 'Today', shortLabel: 'Today' },
  { id: 'yesterday', label: 'Yesterday', shortLabel: 'Yesterday' },
  { id: '7d', label: 'Last 7 Days', shortLabel: '7D' },
  { id: '14d', label: 'Last 14 Days', shortLabel: '14D' },
  { id: '30d', label: 'Last 30 Days', shortLabel: '30D' },
  { id: '90d', label: 'Last 90 Days', shortLabel: '90D' },
  { id: 'all', label: 'All Time', shortLabel: 'All Time' },
]

export function parseAdminDateRange(raw: string | null | undefined): AdminDateRange {
  switch ((raw ?? '').trim().toLowerCase()) {
    case 'today':
      return 'today'
    case 'yesterday':
      return 'yesterday'
    case '7d':
      return '7d'
    case '14d':
      return '14d'
    case '30d':
      return '30d'
    case '90d':
      return '90d'
    case 'all':
      return 'all'
    default:
      return '14d'
  }
}

export function getAdminDateRangeLabel(range: AdminDateRange): string {
  return ADMIN_DATE_RANGES.find(r => r.id === range)?.label ?? 'Last 14 Days'
}

export type PostHogDailyRow = {
  date: string
  visitors: number
  pageViews: number
  roomsCreated: number
  playersJoined: number
  answersSubmitted: number
}

export type PostHogTotalsBlock = {
  uniqueVisitors: number
  pageViews: number
  roomsCreated: number
  playersJoined: number
  answersSubmitted: number
  correctAnswers: number
  gamesCompleted: number
  decksGenerated: number
  chatMessages: number
  reactionsSent: number
}

export type PostHogHistoricalMetrics = {
  since: string | null
  totals: PostHogTotalsBlock
  rangeTotals: PostHogTotalsBlock
  daily: Record<string, PostHogDailyRow>
  topPages: Record<string, number>
  topModes: Record<string, number>
  topCountries: Record<string, number>
}

export type PostHogQueryResult =
  | { ok: true; data: PostHogHistoricalMetrics }
  | { ok: false; configured: boolean; error: string | null }

const CACHE_TTL_MS = 60_000
const rangeCache = new Map<AdminDateRange, { at: number; result: PostHogQueryResult }>()

function getApiConfig(): { apiHost: string; apiKey: string; projectId: string } | null {
  const apiKey = process.env.POSTHOG_PERSONAL_API_KEY?.trim() || ''
  const projectId = process.env.POSTHOG_PROJECT_ID?.trim() || ''
  if (!apiKey || !projectId) return null

  const overrideHost = process.env.POSTHOG_API_HOST?.trim()
  if (overrideHost) {
    return { apiHost: overrideHost.replace(/\/+$/, ''), apiKey, projectId }
  }
  const ingestHost = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || 'https://us.i.posthog.com'
  const apiHost = ingestHost.includes('eu.')
    ? 'https://eu.posthog.com'
    : 'https://us.posthog.com'
  return { apiHost, apiKey, projectId }
}

export function isPostHogQueryConfigured(): boolean {
  return Boolean(getApiConfig())
}

function buildRangeWhereClause(range: AdminDateRange): string {
  switch (range) {
    case 'today':
      return 'toDate(timestamp) = toDate(now())'
    case 'yesterday':
      return 'toDate(timestamp) = toDate(now() - INTERVAL 1 DAY)'
    case '7d':
      return 'timestamp >= toDate(now() - INTERVAL 6 DAY)'
    case '14d':
      return 'timestamp >= toDate(now() - INTERVAL 13 DAY)'
    case '30d':
      return 'timestamp >= toDate(now() - INTERVAL 29 DAY)'
    case '90d':
      return 'timestamp >= toDate(now() - INTERVAL 89 DAY)'
    case 'all':
      return '1 = 1'
  }
}

async function runHogQL(
  cfg: { apiHost: string; apiKey: string; projectId: string },
  query: string
): Promise<unknown[][]> {
  const url = `${cfg.apiHost}/api/projects/${encodeURIComponent(cfg.projectId)}/query/`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      query: {
        kind: 'HogQLQuery',
        query,
      },
    }),
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  })

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`PostHog API ${res.status}: ${body.slice(0, 120) || res.statusText}`)
  }

  const json = (await res.json()) as { results?: unknown[][] }
  return Array.isArray(json.results) ? json.results : []
}

function normalizePagePath(raw: unknown): string {
  const s = String(raw ?? '').split('?')[0].split('#')[0].trim()
  if (!s || !s.startsWith('/')) return '/'
  if (s.startsWith('/play/')) return '/play/[code]'
  return s.slice(0, 80)
}

function mapTotalsRow(row: unknown[], offset = 0): PostHogTotalsBlock {
  return {
    uniqueVisitors: Number(row[offset] ?? 0) || 0,
    pageViews: Number(row[offset + 1] ?? 0) || 0,
    roomsCreated: Number(row[offset + 2] ?? 0) || 0,
    playersJoined: Number(row[offset + 3] ?? 0) || 0,
    answersSubmitted: Number(row[offset + 4] ?? 0) || 0,
    correctAnswers: Number(row[offset + 5] ?? 0) || 0,
    gamesCompleted: Number(row[offset + 6] ?? 0) || 0,
    decksGenerated: Number(row[offset + 7] ?? 0) || 0,
    chatMessages: Number(row[offset + 8] ?? 0) || 0,
    reactionsSent: Number(row[offset + 9] ?? 0) || 0,
  }
}

export async function fetchPostHogHistoricalMetrics(
  range: AdminDateRange = '14d'
): Promise<PostHogQueryResult> {
  const cfg = getApiConfig()
  if (!cfg) {
    return { ok: false, configured: false, error: null }
  }

  const cached = rangeCache.get(range)
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.result
  }

  const rangeWhere = buildRangeWhereClause(range)
  const eventList = `'$pageview', 'room_created', 'player_joined', 'question_answered', 'game_completed', 'deck_generated', 'chat_message_sent', 'reaction_sent'`

  try {
    const queries: Promise<unknown[][]>[] = [
      // All-time totals + earliest timestamp
      runHogQL(
        cfg,
        `SELECT
          toString(min(timestamp)),
          count(DISTINCT if(event = '$pageview', distinct_id, null)),
          countIf(event = '$pageview'),
          countIf(event = 'room_created'),
          countIf(event = 'player_joined'),
          countIf(event = 'question_answered'),
          countIf(event = 'question_answered' AND (toString(properties.correct) = 'true' OR toString(properties.correct) = '1')),
          countIf(event = 'game_completed'),
          countIf(event = 'deck_generated'),
          countIf(event = 'chat_message_sent'),
          countIf(event = 'reaction_sent')
        FROM events
        WHERE event IN (${eventList})`
      ),
      // Daily series for selected range
      runHogQL(
        cfg,
        `SELECT
          toString(toDate(timestamp)) AS d,
          count(DISTINCT if(event = '$pageview', distinct_id, null)),
          countIf(event = '$pageview'),
          countIf(event = 'room_created'),
          countIf(event = 'player_joined'),
          countIf(event = 'question_answered')
        FROM events
        WHERE ${rangeWhere}
          AND event IN ('$pageview', 'room_created', 'player_joined', 'question_answered')
        GROUP BY d
        ORDER BY d ASC`
      ),
      // Top pages for selected range
      runHogQL(
        cfg,
        `SELECT
          properties.$pathname AS p,
          count() AS c
        FROM events
        WHERE ${rangeWhere}
          AND event = '$pageview'
          AND properties.$pathname IS NOT NULL
          AND not(startsWith(toString(properties.$pathname), '/admin'))
        GROUP BY p
        ORDER BY c DESC
        LIMIT 25`
      ),
      // Top quiz modes for selected range
      runHogQL(
        cfg,
        `SELECT
          toString(properties.mode) AS m,
          count() AS c
        FROM events
        WHERE ${rangeWhere}
          AND event = 'deck_generated'
          AND properties.mode IS NOT NULL
        GROUP BY m
        ORDER BY c DESC
        LIMIT 20`
      ),
      // Top countries for selected range
      runHogQL(
        cfg,
        `SELECT
          upper(toString(properties.$geoip_country_code)) AS cc,
          count(DISTINCT distinct_id) AS c
        FROM events
        WHERE ${rangeWhere}
          AND event = '$pageview'
          AND properties.$geoip_country_code IS NOT NULL
          AND toString(properties.$geoip_country_code) != ''
        GROUP BY cc
        ORDER BY c DESC
        LIMIT 30`
      ),
    ]

    if (range !== 'all') {
      queries.push(
        runHogQL(
          cfg,
          `SELECT
            count(DISTINCT if(event = '$pageview', distinct_id, null)),
            countIf(event = '$pageview'),
            countIf(event = 'room_created'),
            countIf(event = 'player_joined'),
            countIf(event = 'question_answered'),
            countIf(event = 'question_answered' AND (toString(properties.correct) = 'true' OR toString(properties.correct) = '1')),
            countIf(event = 'game_completed'),
            countIf(event = 'deck_generated'),
            countIf(event = 'chat_message_sent'),
            countIf(event = 'reaction_sent')
          FROM events
          WHERE ${rangeWhere}
            AND event IN (${eventList})`
        )
      )
    }

    const results = await Promise.all(queries)
    const totalsRows = results[0] ?? []
    const dailyRows = results[1] ?? []
    const pageRows = results[2] ?? []
    const modeRows = results[3] ?? []
    const countryRows = results[4] ?? []
    const rangeRows = results[5]

    const row = totalsRows[0] ?? []
    const rawSince = row[0] ? String(row[0]).slice(0, 10) : null
    const since = rawSince && /^\d{4}-\d{2}-\d{2}$/.test(rawSince) ? rawSince : null
    const allTimeTotals = mapTotalsRow(row, 1)
    const rangeTotals =
      range === 'all' ? allTimeTotals : mapTotalsRow(rangeRows?.[0] ?? [], 0)

    const daily: Record<string, PostHogDailyRow> = {}
    for (const r of dailyRows) {
      const date = String(r[0] ?? '').slice(0, 10)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
      daily[date] = {
        date,
        visitors: Number(r[1] ?? 0) || 0,
        pageViews: Number(r[2] ?? 0) || 0,
        roomsCreated: Number(r[3] ?? 0) || 0,
        playersJoined: Number(r[4] ?? 0) || 0,
        answersSubmitted: Number(r[5] ?? 0) || 0,
      }
    }

    const topPages: Record<string, number> = {}
    for (const r of pageRows) {
      const path = normalizePagePath(r[0])
      if (path.startsWith('/admin')) continue
      topPages[path] = (topPages[path] ?? 0) + (Number(r[1] ?? 0) || 0)
    }

    const topModes: Record<string, number> = {}
    for (const r of modeRows) {
      const mode = String(r[0] ?? '').trim()
      if (!mode || mode === 'null' || mode === 'undefined') continue
      topModes[mode] = Number(r[1] ?? 0) || 0
    }

    const topCountries: Record<string, number> = {}
    for (const r of countryRows) {
      const cc = String(r[0] ?? '').trim().toUpperCase()
      if (!/^[A-Z]{2}$/.test(cc) || cc === 'XX' || cc === 'T1' || cc === 'ZZ') continue
      const count = Number(r[1] ?? 0) || 0
      if (count > 0) topCountries[cc] = (topCountries[cc] ?? 0) + count
    }

    const result: PostHogQueryResult = {
      ok: true,
      data: {
        since,
        totals: allTimeTotals,
        rangeTotals,
        daily,
        topPages,
        topModes,
        topCountries,
      },
    }
    rangeCache.set(range, { at: Date.now(), result })
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to query PostHog.'
    const result: PostHogQueryResult = { ok: false, configured: true, error: message }
    rangeCache.set(range, { at: Date.now() - CACHE_TTL_MS + 10_000, result })
    return result
  }
}
