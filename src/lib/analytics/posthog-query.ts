export type PostHogDailyRow = {
  date: string
  visitors: number
  pageViews: number
  roomsCreated: number
  playersJoined: number
  answersSubmitted: number
}

export type PostHogHistoricalMetrics = {
  since: string | null
  totals: {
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
  daily: Record<string, PostHogDailyRow>
  topPages: Record<string, number>
  topModes: Record<string, number>
}

export type PostHogQueryResult =
  | { ok: true; data: PostHogHistoricalMetrics }
  | { ok: false; configured: boolean; error: string | null }

const CACHE_TTL_MS = 60_000
let cache: { at: number; result: PostHogQueryResult } | null = null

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

export async function fetchPostHogHistoricalMetrics(): Promise<PostHogQueryResult> {
  const cfg = getApiConfig()
  if (!cfg) {
    return { ok: false, configured: false, error: null }
  }

  if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.result
  }

  try {
    const [totalsRows, dailyRows, pageRows, modeRows] = await Promise.all([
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
        WHERE event IN ('$pageview', 'room_created', 'player_joined', 'question_answered', 'game_completed', 'deck_generated', 'chat_message_sent', 'reaction_sent')`
      ),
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
        WHERE timestamp >= now() - INTERVAL 14 DAY
          AND event IN ('$pageview', 'room_created', 'player_joined', 'question_answered')
        GROUP BY d
        ORDER BY d ASC`
      ),
      runHogQL(
        cfg,
        `SELECT
          properties.$pathname AS p,
          count() AS c
        FROM events
        WHERE event = '$pageview'
          AND properties.$pathname IS NOT NULL
          AND not(startsWith(toString(properties.$pathname), '/admin'))
        GROUP BY p
        ORDER BY c DESC
        LIMIT 25`
      ),
      runHogQL(
        cfg,
        `SELECT
          toString(properties.mode) AS m,
          count() AS c
        FROM events
        WHERE event = 'deck_generated'
          AND properties.mode IS NOT NULL
        GROUP BY m
        ORDER BY c DESC
        LIMIT 20`
      ),
    ])

    const row = totalsRows[0] ?? []
    const rawSince = row[0] ? String(row[0]).slice(0, 10) : null
    const since = rawSince && /^\d{4}-\d{2}-\d{2}$/.test(rawSince) ? rawSince : null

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

    const result: PostHogQueryResult = {
      ok: true,
      data: {
        since,
        totals: {
          uniqueVisitors: Number(row[1] ?? 0) || 0,
          pageViews: Number(row[2] ?? 0) || 0,
          roomsCreated: Number(row[3] ?? 0) || 0,
          playersJoined: Number(row[4] ?? 0) || 0,
          answersSubmitted: Number(row[5] ?? 0) || 0,
          correctAnswers: Number(row[6] ?? 0) || 0,
          gamesCompleted: Number(row[7] ?? 0) || 0,
          decksGenerated: Number(row[8] ?? 0) || 0,
          chatMessages: Number(row[9] ?? 0) || 0,
          reactionsSent: Number(row[10] ?? 0) || 0,
        },
        daily,
        topPages,
        topModes,
      },
    }
    cache = { at: Date.now(), result }
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to query PostHog.'
    const result: PostHogQueryResult = { ok: false, configured: true, error: message }
    cache = { at: Date.now() - CACHE_TTL_MS + 10_000, result }
    return result
  }
}
