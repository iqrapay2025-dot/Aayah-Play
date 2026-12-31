import { randomInt, timingSafeEqual } from 'node:crypto'
import {
  recordAnswerSubmitted,
  recordChatOrReaction,
  recordGameFinished,
  recordPlayerJoined,
  recordRoomClosed,
  recordRoomCreated,
} from '@/lib/analytics/admin-metrics'
import { captureServerEvent } from '@/lib/analytics/posthog-server'
import { QUESTIONS } from '@/lib/game/questions'
import {
  checkRateLimit,
  isBodyTooLarge,
  sanitizeAudioUrl,
  stripControlChars,
} from '@/lib/game/ratelimit'
import { TEAMS, TeamId, getActiveTeams } from '@/lib/game/session'
import { getStore } from '@/lib/game/store'
import {
  ALL_QUIZ_TYPES,
  QuizQuestion,
  QuizType,
  generateQuestions,
  isTypedAnswerMatch,
  lookupSurahContext,
} from '@/lib/game/surahs'
import { PresenterThemeId, isValidTheme } from '@/lib/game/themes'

const VALID_TYPES = new Set<string>(ALL_QUIZ_TYPES)

export const dynamic = 'force-dynamic'

export type Phase = 'lobby' | 'countdown' | 'question' | 'reveal' | 'leaderboard' | 'finished'

export type RoomSettings = {
  seconds: 10 | 15 | 20 | 30
  speedScoring: boolean
  showLeaderboard: boolean
  teamMode: boolean
  teamCount: number
  maxPlayers: number
  allowLateJoin: boolean
  theme: PresenterThemeId
  hideResults: boolean
  autoAdvance: boolean
  leaderboardSeconds: 10 | 15
}

export type ChatReplyRef = {
  id: string
  name: string
  text: string
}

export type ChatMessage = {
  id: string
  senderId: string
  name: string
  isHost: boolean
  avatar?: string
  text: string
  at: number
  replyTo?: ChatReplyRef
}

export type ReactionItem = {
  id: string
  emoji: string
  at: number
}

type Room = {
  host: string
  title?: string
  questions?: QuizQuestion[]
  q: number
  phase: Phase
  at: number
  revealAt: number
  leaderboardAt?: number
  graceEndsAt?: number
  extraSeconds?: number
  usedKeys?: string[]
  answeredQs?: number[]
  settings?: Partial<RoomSettings>
  reactions?: ReactionItem[]
  chat?: ChatMessage[]
  closed?: boolean
}

const TTL = 7200
const COUNTDOWN_MS = 3000
const REVEAL_AUTO_SEC = 6
const GRACE_SECONDS = 10
const ROOM_CACHE_TTL_MS = 1500
const MAX_CACHE_ENTRIES = 200
const MAX_ROOM_PLAYERS = 1000

type RoomSnapshot = {
  at: number
  wasReveal: boolean
  wasFinished: boolean
  room: Room
  settings: RoomSettings
  roomQuestions: QuizQuestion[]
  players: Record<string, string>
  avatars: Record<string, string>
  teams: Record<string, string>
  scores: Record<string, number>
  prevScores: Record<string, number>
  streaks: Record<string, number>
  bestStreaks: Record<string, number>
  correctCounts: Record<string, number>
  totalTimeMs: Record<string, number>
  answeredCounts: Record<string, number>
  answersMap: Record<string, string>
  ptsMap: Record<string, string>
  timesMap: Record<string, string>
  allAnswersByQ: Record<number, Record<string, string>>
}

const roomCache = new Map<string, RoomSnapshot>()

function invalidateRoomCache(code: string): void {
  roomCache.delete(code)
}

function setCachedSnapshot(code: string, snapshot: RoomSnapshot): void {
  if (roomCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = roomCache.keys().next().value
    if (oldestKey) roomCache.delete(oldestKey)
  }
  roomCache.set(code, snapshot)
}

const DEFAULT_SETTINGS: RoomSettings = {
  seconds: 20,
  speedScoring: true,
  showLeaderboard: true,
  teamMode: false,
  teamCount: 2,
  maxPlayers: MAX_ROOM_PLAYERS,
  allowLateJoin: true,
  theme: 'alabaster',
  hideResults: false,
  autoAdvance: true,
  leaderboardSeconds: 10,
}

const VALID_AVATARS = new Set([
  'crescent',
  'compass',
  'lantern',
  'book',
  'wave',
  'peak',
  'arch',
  'palm',
  'shield',
  'dome',
])
const VALID_TEAMS = new Set<TeamId>(TEAMS.map(t => t.id))

const clampTeamCount = (raw: unknown, fallback = 2): number => {
  const n = Math.floor(Number(raw))
  if (!Number.isFinite(n) || n < 2) return fallback
  return Math.min(TEAMS.length, n)
}

const clampMaxPlayers = (raw: unknown, fallback = MAX_ROOM_PLAYERS): number => {
  const n = Math.floor(Number(raw))
  if (!Number.isFinite(n) || n < 2) return fallback
  return Math.min(MAX_ROOM_PLAYERS, n)
}

const questionKeyOf = (q: QuizQuestion | undefined): string | null => {
  if (!q) return null
  if (q.key && q.key.trim()) return q.key.trim()
  return `${q.type ?? 'classic'}:${q.prompt ?? q.clue}`
}

const addUnique = (arr: string[] | undefined, value: string | null): string[] => {
  const next = arr ? [...arr] : []
  if (value && !next.includes(value)) next.push(value)
  return next.slice(-300)
}

const addUniqueNum = (arr: number[] | undefined, value: number): number[] => {
  const next = arr ? [...arr] : []
  if (value >= 0 && !next.includes(value)) next.push(value)
  return next
}
const VALID_REACTIONS = new Map<string, string>([
  ['thumbs-up', 'thumbs-up'],
  ['👍', 'thumbs-up'],
  ['heart', 'heart'],
  ['❤️', 'heart'],
  ['❤', 'heart'],
  ['clap', 'clap'],
  ['👏', 'clap'],
  ['flame', 'flame'],
  ['🔥', 'flame'],
  ['wow', 'wow'],
  ['😮', 'wow'],
])

const bad = (error: string, status = 400) => Response.json({ error }, { status })
const HOST_ACTIONS = new Set([
  'settings',
  'kick',
  'extend_timer',
  'reset_question',
  'play_again',
  'end_timer',
  'next',
  'prev',
  'close_room',
  'update_questions',
])
function isValidHostToken(provided: unknown, expected: string): boolean {
  if (typeof provided !== 'string' || !provided || !expected) return false
  const a = Buffer.from(provided, 'utf8')
  const b = Buffer.from(expected, 'utf8')
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
const normalizeCode = (value: unknown) => String(value ?? '').replace(/\D/g, '').slice(0, 6)
const sanitizeAvatar = (value: unknown) => {
  const id = String(value ?? '').trim().toLowerCase()
  return VALID_AVATARS.has(id) ? id : 'crescent'
}
const sanitizeTeam = (value: unknown): TeamId | null => {
  const id = String(value ?? '').trim().toLowerCase() as TeamId
  return VALID_TEAMS.has(id) ? id : null
}

const getRoomSettings = (room: Room): RoomSettings => ({
  seconds:
    room.settings?.seconds === 10 ||
    room.settings?.seconds === 15 ||
    room.settings?.seconds === 30
      ? room.settings.seconds
      : 20,
  speedScoring: room.settings?.speedScoring !== false,
  showLeaderboard: room.settings?.showLeaderboard !== false,
  teamMode: room.settings?.teamMode === true,
  teamCount: clampTeamCount(room.settings?.teamCount, 2),
  maxPlayers: clampMaxPlayers(room.settings?.maxPlayers, MAX_ROOM_PLAYERS),
  allowLateJoin: room.settings?.allowLateJoin !== false,
  theme: isValidTheme(room.settings?.theme) ? room.settings.theme : 'alabaster',
  hideResults: room.settings?.hideResults === true,
  autoAdvance: room.settings?.autoAdvance !== false,
  leaderboardSeconds: room.settings?.leaderboardSeconds === 15 ? 15 : 10,
})

const getRoomQuestions = (room: Room): QuizQuestion[] => {
  if (Array.isArray(room.questions) && room.questions.length > 0) {
    return room.questions
  }
  return QUESTIONS.map(q => ({
    clue: q.clue,
    prompt: 'Which Surah matches this clue?',
    options: [...q.options],
    answer: q.answer,
  }))
}

function computeTiming(
  room: Room,
  settings: RoomSettings,
  roomQuestions: QuizQuestion[],
  now: number
): {
  effectivePhase: Phase
  countdownLeft: number
  questionStartAt: number
  totalSeconds: number
  timeLeft: number
  graceActive: boolean
} {
  const q = roomQuestions[room.q]
  const totalSeconds = settings.seconds + Math.max(0, room.extraSeconds ?? 0)
  const hasGrace = Boolean(room.graceEndsAt && room.graceEndsAt > 0)

  if (room.phase === 'countdown' && q) {
    const countdownEnd = room.at + COUNTDOWN_MS
    if (now < countdownEnd) {
      return {
        effectivePhase: 'countdown',
        countdownLeft: Math.max(1, Math.ceil((countdownEnd - now) / 1000)),
        questionStartAt: countdownEnd,
        totalSeconds,
        timeLeft: totalSeconds,
        graceActive: false,
      }
    }
    const qEnd = countdownEnd + totalSeconds * 1000
    const effectiveEnd = hasGrace ? Math.min(qEnd, room.graceEndsAt!) : qEnd
    if (now >= effectiveEnd) {
      return {
        effectivePhase: 'reveal',
        countdownLeft: 0,
        questionStartAt: countdownEnd,
        totalSeconds,
        timeLeft: 0,
        graceActive: false,
      }
    }
    return {
      effectivePhase: 'question',
      countdownLeft: 0,
      questionStartAt: countdownEnd,
      totalSeconds,
      timeLeft: Math.max(0, Math.ceil((effectiveEnd - now) / 1000)),
      graceActive: hasGrace && effectiveEnd < qEnd,
    }
  }

  if (room.phase === 'question' && q) {
    const qEnd = room.at + totalSeconds * 1000
    const effectiveEnd = hasGrace ? Math.min(qEnd, room.graceEndsAt!) : qEnd
    if (now >= effectiveEnd) {
      return {
        effectivePhase: 'reveal',
        countdownLeft: 0,
        questionStartAt: room.at,
        totalSeconds,
        timeLeft: 0,
        graceActive: false,
      }
    }
    return {
      effectivePhase: 'question',
      countdownLeft: 0,
      questionStartAt: room.at,
      totalSeconds,
      timeLeft: Math.max(0, Math.ceil((effectiveEnd - now) / 1000)),
      graceActive: hasGrace && effectiveEnd < qEnd,
    }
  }

  return {
    effectivePhase: room.phase,
    countdownLeft: 0,
    questionStartAt: room.at,
    totalSeconds,
    timeLeft: 0,
    graceActive: false,
  }
}

function sanitizeQuestions(input: unknown): QuizQuestion[] | null {
  if (!Array.isArray(input) || input.length === 0) return null
  const out: QuizQuestion[] = []
  for (const raw of input.slice(0, 50)) {
    if (!raw || typeof raw !== 'object') return null
    const obj = raw as Record<string, unknown>
    const rawType = String(obj.type ?? '').trim()
    const type = VALID_TYPES.has(rawType) ? (rawType as QuizType) : undefined
    const clue = String(obj.clue ?? '').trim().slice(0, 24) || 'book'
    const prompt = String(obj.prompt ?? 'Which Surah matches this clue?').trim().slice(0, 140)
    const rawOptions = Array.isArray(obj.options) ? obj.options : []
    const options = rawOptions
      .slice(0, 4)
      .map(o => String(o ?? '').trim().slice(0, 48))
      .filter(Boolean)
    const answer = Number(obj.answer)
    const minOpts = type === 'type-answer' ? 1 : 2
    if (
      options.length < minOpts ||
      !Number.isInteger(answer) ||
      answer < 0 ||
      answer >= options.length
    ) {
      return null
    }
    const acceptedAnswers = Array.isArray(obj.acceptedAnswers)
      ? obj.acceptedAnswers.slice(0, 12).map(a => String(a ?? '').trim().slice(0, 60)).filter(Boolean)
      : undefined
    const explanation = String(obj.explanation ?? '').trim().slice(0, 260)
    const clues = Array.isArray(obj.clues)
      ? obj.clues.slice(0, 4).map(c => String(c ?? '').trim().slice(0, 12)).filter(Boolean)
      : undefined
    const arabic = String(obj.arabic ?? '').trim().slice(0, 360) || undefined
    const translation = String(obj.translation ?? '').trim().slice(0, 360) || undefined
    const hint = String(obj.hint ?? '').trim().slice(0, 140) || undefined
    const audioUrl = sanitizeAudioUrl(obj.audioUrl)
    const key = typeof obj.key === 'string' && obj.key.trim() ? obj.key.trim().slice(0, 64) : undefined

    out.push({
      ...(key ? { key } : {}),
      ...(type ? { type } : {}),
      clue,
      ...(clues && clues.length > 0 ? { clues } : {}),
      prompt,
      ...(arabic ? { arabic } : {}),
      ...(translation ? { translation } : {}),
      ...(hint ? { hint } : {}),
      ...(audioUrl ? { audioUrl } : {}),
      options,
      ...(acceptedAnswers && acceptedAnswers.length > 0 ? { acceptedAnswers } : {}),
      answer,
      ...(explanation ? { explanation } : {}),
    })
  }
  return out.length > 0 ? out : null
}

function sanitizeSettings(input: unknown, fallback: RoomSettings = DEFAULT_SETTINGS): RoomSettings {
  if (!input || typeof input !== 'object') return { ...fallback }
  const obj = input as Record<string, unknown>
  const rawSec = Number(obj.seconds)
  return {
    seconds:
      rawSec === 10 || rawSec === 15 || rawSec === 20 || rawSec === 30
        ? rawSec
        : fallback.seconds,
    speedScoring:
      typeof obj.speedScoring === 'boolean' ? obj.speedScoring : fallback.speedScoring,
    showLeaderboard:
      typeof obj.showLeaderboard === 'boolean' ? obj.showLeaderboard : fallback.showLeaderboard,
    teamMode: typeof obj.teamMode === 'boolean' ? obj.teamMode : fallback.teamMode,
    teamCount:
      obj.teamCount !== undefined
        ? clampTeamCount(obj.teamCount, fallback.teamCount)
        : fallback.teamCount,
    maxPlayers:
      obj.maxPlayers !== undefined
        ? clampMaxPlayers(obj.maxPlayers, fallback.maxPlayers)
        : fallback.maxPlayers,
    allowLateJoin:
      typeof obj.allowLateJoin === 'boolean' ? obj.allowLateJoin : fallback.allowLateJoin,
    theme: isValidTheme(obj.theme) ? obj.theme : fallback.theme,
    hideResults:
      typeof obj.hideResults === 'boolean' ? obj.hideResults : fallback.hideResults,
    autoAdvance:
      typeof obj.autoAdvance === 'boolean' ? obj.autoAdvance : fallback.autoAdvance,
    leaderboardSeconds:
      Number(obj.leaderboardSeconds) === 15
        ? 15
        : Number(obj.leaderboardSeconds) === 10
          ? 10
          : fallback.leaderboardSeconds,
  }
}

export async function GET(req: Request) {
  const u = new URL(req.url).searchParams
  const code = normalizeCode(u.get('code'))
  const playerId = u.get('playerId')?.trim() || ''
  const hostToken = u.get('host')?.trim() || ''
  const metaOnly = u.get('meta') === '1'
  if (!code) return bad('Game not found', 404)

  const now = Date.now()
  const r = getStore()
  const k = `game:${code}`

  let cached = roomCache.get(code)
  if (cached && now - cached.at > ROOM_CACHE_TTL_MS) {
    roomCache.delete(code)
    cached = undefined
  }

  if (metaOnly) {
    const room = cached ? cached.room : await r.get<Room>(k)
    if (!room) {
      const rl = await checkRateLimit(req, 'game_get_miss', 40, 60)
      if (!rl.allowed) return bad('Too many lookups. Please wait briefly.', 429)
      return bad('Game not found', 404)
    }
    if (room.closed) return bad('This session has been ended by the host', 410)
    const settings = getRoomSettings(room)
    const roomQuestions = getRoomQuestions(room)
    const timing = computeTiming(room, settings, roomQuestions, now)
    return Response.json({
      exists: true,
      title: room.title ?? 'Surah Emoji Classics',
      phase: timing.effectivePhase,
      teamMode: settings.teamMode,
      teamCount: settings.teamCount,
      allowLateJoin: settings.allowLateJoin,
    })
  }

  // Bypass cache if timer transitioned into reveal or finished since cached snapshot
  if (cached) {
    const timingNow = computeTiming(cached.room, cached.settings, cached.roomQuestions, now)
    const needRevealNow =
      timingNow.effectivePhase === 'reveal' || timingNow.effectivePhase === 'leaderboard'
    const needFinishedNow = timingNow.effectivePhase === 'finished'
    if ((needRevealNow && !cached.wasReveal) || (needFinishedNow && !cached.wasFinished)) {
      cached = undefined
    }
  }

  let snapshot = cached
  if (!snapshot) {
    const room = await r.get<Room>(k)
    if (!room) {
      const rl = await checkRateLimit(req, 'game_get_miss', 40, 60)
      if (!rl.allowed) return bad('Too many lookups. Please wait briefly.', 429)
      return bad('Game not found', 404)
    }
    if (room.closed) {
      return Response.json({
        closed: true,
        title: room.title ?? 'Quiz Session',
      })
    }

    const settings = getRoomSettings(room)
    const roomQuestions = getRoomQuestions(room)
    const q = roomQuestions[room.q]
    const timing = computeTiming(room, settings, roomQuestions, now)
    const needReveal = Boolean(
      q && (timing.effectivePhase === 'reveal' || timing.effectivePhase === 'leaderboard')
    )
    const needFinished = timing.effectivePhase === 'finished'
    const needPrevScores =
      timing.effectivePhase !== 'lobby' &&
      timing.effectivePhase !== 'countdown' &&
      timing.effectivePhase !== 'question'

    const [
      playersRes,
      avatarsRes,
      teamsRes,
      scoresRes,
      prevScoresRes,
      streaksRes,
      bestStreaksRes,
      correctCountsRes,
      totalTimeMsRes,
      answeredCountsRes,
      answersRes,
      ptsRes,
      timesRes,
    ] = await Promise.all([
      r.hgetall<Record<string, string>>(`${k}:names`),
      r.hgetall<Record<string, string>>(`${k}:avatars`),
      settings.teamMode
        ? r.hgetall<Record<string, string>>(`${k}:teams`)
        : Promise.resolve(null),
      r.hgetall<Record<string, number>>(`${k}:scores`),
      needPrevScores
        ? r.hgetall<Record<string, number>>(`${k}:prevScores`)
        : Promise.resolve(null),
      r.hgetall<Record<string, number>>(`${k}:streaks`),
      r.hgetall<Record<string, number>>(`${k}:bestStreaks`),
      r.hgetall<Record<string, number>>(`${k}:correctCount`),
      needFinished
        ? r.hgetall<Record<string, number>>(`${k}:totalTimeMs`)
        : Promise.resolve(null),
      needFinished
        ? r.hgetall<Record<string, number>>(`${k}:answeredCount`)
        : Promise.resolve(null),
      q ? r.hgetall<Record<string, string>>(`${k}:a${room.q}`) : Promise.resolve(null),
      q ? r.hgetall<Record<string, string>>(`${k}:pts${room.q}`) : Promise.resolve(null),
      needReveal ? r.hgetall<Record<string, string>>(`${k}:times${room.q}`) : Promise.resolve(null),
    ])

    const allAnswersByQ: Record<number, Record<string, string>> = {}
    if (needFinished) {
      const fetchedAll = await Promise.all(
        roomQuestions.map((_, qi) => r.hgetall<Record<string, string>>(`${k}:a${qi}`))
      )
      fetchedAll.forEach((m, qi) => {
        if (m) allAnswersByQ[qi] = m
      })
    }

    snapshot = {
      at: now,
      wasReveal: needReveal,
      wasFinished: needFinished,
      room,
      settings,
      roomQuestions,
      players: playersRes ?? {},
      avatars: avatarsRes ?? {},
      teams: teamsRes ?? {},
      scores: scoresRes ?? {},
      prevScores: prevScoresRes ?? {},
      streaks: streaksRes ?? {},
      bestStreaks: bestStreaksRes ?? {},
      correctCounts: correctCountsRes ?? {},
      totalTimeMs: totalTimeMsRes ?? {},
      answeredCounts: answeredCountsRes ?? {},
      answersMap: answersRes ?? {},
      ptsMap: ptsRes ?? {},
      timesMap: timesRes ?? {},
      allAnswersByQ,
    }
    setCachedSnapshot(code, snapshot)
  }

  const {
    room,
    settings,
    roomQuestions,
    players,
    avatars,
    teams,
    scores,
    prevScores,
    streaks,
    bestStreaks,
    correctCounts,
    totalTimeMs,
    answeredCounts,
    answersMap,
    ptsMap,
    timesMap,
    allAnswersByQ,
  } = snapshot

  const q = roomQuestions[room.q]
  const timing = computeTiming(room, settings, roomQuestions, now)
  const isHostCaller = isValidHostToken(hostToken, room.host)
  const isHostPlaying =
    isHostCaller && Boolean(playerId && Object.prototype.hasOwnProperty.call(players, playerId))

  const answered = q ? Object.keys(answersMap).length : 0
  const showAnswer = Boolean(
    q && (timing.effectivePhase === 'reveal' || timing.effectivePhase === 'leaderboard')
  )

  let counts: number[] | null = null
  let fastestId: string | null = null
  let myRound: { choice: number | null; points: number; correct: boolean } | null = null

  if (q && showAnswer) {
    if (q.type === 'type-answer') {
      let correctTotal = 0
      let wrongTotal = 0
      for (const rawChoice of Object.values(answersMap)) {
        if (Number(rawChoice) === 0) correctTotal += 1
        else wrongTotal += 1
      }
      counts = [correctTotal, wrongTotal]
    } else {
      counts = q.options.map(() => 0)
      for (const rawChoice of Object.values(answersMap)) {
        const idx = Number(rawChoice)
        if (Number.isInteger(idx) && idx >= 0 && idx < counts.length) {
          counts[idx] += 1
        }
      }
    }
    let bestMs = Infinity
    for (const [id, rawMs] of Object.entries(timesMap)) {
      const ms = Number(rawMs)
      if (Number.isFinite(ms) && ms > 0 && ms < bestMs) {
        bestMs = ms
        fastestId = id
      }
    }
  }
  if (q && playerId && Object.prototype.hasOwnProperty.call(players, playerId)) {
    const hasAnswered = Object.prototype.hasOwnProperty.call(answersMap, playerId)
    const choice = hasAnswered ? Number(answersMap[playerId]) : null
    const points = hasAnswered ? Number(ptsMap[playerId] ?? 0) : 0
    myRound = {
      choice,
      points,
      correct: choice === q.answer,
    }
  }

  const board = Object.entries(players)
    .map(([id, name]) => {
      const score = Number(scores[id] ?? 0)
      const prevScore = Number(prevScores[id] ?? 0)
      const team = sanitizeTeam(teams[id])
      const streak = Number(streaks[id] ?? 0)
      const bestStreak = Number(bestStreaks[id] ?? streak)
      const correctCount = Number(correctCounts[id] ?? 0)
      const ansCnt = Number(answeredCounts[id] ?? 0)
      const timeSum = Number(totalTimeMs[id] ?? 0)
      const avgTimeSec = ansCnt > 0 ? Number((timeSum / ansCnt / 1000).toFixed(1)) : null
      return {
        id,
        name: String(name),
        avatar: sanitizeAvatar(avatars[id]),
        team,
        score,
        prevScore,
        delta: Math.max(0, score - prevScore),
        streak,
        bestStreak,
        correctCount,
        avgTimeSec,
      }
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))

  const teamBuckets = new Map<TeamId, { score: number; members: number }>()
  for (const p of board) {
    if (!p.team) continue
    const cur = teamBuckets.get(p.team) ?? { score: 0, members: 0 }
    cur.score += p.score
    cur.members += 1
    teamBuckets.set(p.team, cur)
  }

  const teamBoard = TEAMS.filter(t => teamBuckets.has(t.id))
    .map(t => {
      const stats = teamBuckets.get(t.id)!
      return {
        id: t.id,
        label: t.label,
        color: t.bg,
        soft: t.soft,
        text: t.text,
        score: stats.score,
        members: stats.members,
      }
    })
    .sort((a, b) => b.score - a.score)

  let roomStats: {
    overallAccuracy: number
    totalResponses: number
    toughestQuestionIndex: number | null
    toughestQuestionPrompt: string | null
    toughestQuestionPct: number | null
  } | null = null

  type MissedItem = {
    q: number
    prompt: string
    arabic: string | null
    translation: string | null
    correctAnswer: string
    context: string | null
  }
  let missedQuestions: MissedItem[] | null = null

  if (timing.effectivePhase === 'finished') {
    let totalResp = 0
    let totalCorr = 0
    let toughestIdx: number | null = null
    let toughestPct = 101
    const missed: MissedItem[] = []

    roomQuestions.forEach((rq, qi) => {
      const ansMap = allAnswersByQ[qi] ?? {}
      const entries = Object.entries(ansMap)
      const qTotal = entries.length
      let qCorr = 0
      for (const [, rawVal] of entries) {
        if (Number(rawVal) === rq.answer) qCorr += 1
      }
      totalResp += qTotal
      totalCorr += qCorr
      if (qTotal > 0) {
        const pct = Math.round((qCorr / qTotal) * 100)
        if (pct < toughestPct) {
          toughestPct = pct
          toughestIdx = qi
        }
      }
      if (playerId && Object.prototype.hasOwnProperty.call(players, playerId)) {
        const myChoice = Object.prototype.hasOwnProperty.call(ansMap, playerId)
          ? Number(ansMap[playerId])
          : null
        if (myChoice !== rq.answer) {
          missed.push({
            q: qi,
            prompt: rq.prompt ?? 'Which Surah matches this clue?',
            arabic: rq.arabic ?? null,
            translation: rq.translation ?? null,
            correctAnswer: rq.options[rq.answer] ?? '',
            context: rq.explanation || lookupSurahContext(rq.options[rq.answer] ?? '')?.summary || null,
          })
        }
      }
    })

    roomStats = {
      overallAccuracy: totalResp > 0 ? Math.round((totalCorr / totalResp) * 100) : 0,
      totalResponses: totalResp,
      toughestQuestionIndex: toughestIdx,
      toughestQuestionPrompt:
        toughestIdx !== null ? roomQuestions[toughestIdx]?.prompt ?? null : null,
      toughestQuestionPct: toughestIdx !== null ? toughestPct : null,
    }
    if (playerId) missedQuestions = missed
  }

  const reactions = (room.reactions ?? []).filter(item => now - item.at <= 6000).slice(-14)
  const chat = (room.chat ?? []).slice(-60)

  const contextNote =
    q && (showAnswer || (isHostCaller && !isHostPlaying))
      ? q.explanation || lookupSurahContext(q.options[q.answer] ?? '')?.summary || null
      : null

  const autoNextIn =
    settings.autoAdvance && timing.effectivePhase === 'reveal'
      ? Math.max(
          0,
          Math.ceil(((room.revealAt || now) + REVEAL_AUTO_SEC * 1000 - now) / 1000)
        )
      : settings.autoAdvance && timing.effectivePhase === 'leaderboard'
        ? Math.max(
            0,
            Math.ceil(
              ((room.leaderboardAt || room.revealAt || now) +
                settings.leaderboardSeconds * 1000 -
                now) /
                1000
            )
          )
        : null

  return Response.json({
    title: room.title ?? 'Surah Emoji Classics',
    q: room.q,
    phase: timing.effectivePhase,
    total: roomQuestions.length,
    left: timing.effectivePhase === 'question' ? timing.timeLeft : 0,
    countdownLeft: timing.effectivePhase === 'countdown' ? timing.countdownLeft : 0,
    roundSeconds: timing.totalSeconds,
    extraSeconds: Math.max(0, room.extraSeconds ?? 0),
    graceActive: timing.graceActive,
    autoNextIn,
    answered,
    settings,
    reactions,
    chat,
    nextAudioUrl: roomQuestions[room.q + 1]?.audioUrl ?? null,
    question: q
      ? {
          type: q.type ?? null,
          clue: q.clue,
          clues: q.clues ?? null,
          prompt: q.prompt ?? 'Which Surah matches this clue?',
          arabic: q.arabic ?? null,
          translation: q.translation ?? null,
          hint: q.hint ?? null,
          audioUrl: q.audioUrl ?? null,
          options: q.options,
          answer: showAnswer ? q.answer : null,
          counts: showAnswer ? counts : null,
          context: showAnswer ? contextNote : null,
          ...(isHostCaller && !isHostPlaying
            ? {
                hostAnswer: q.options[q.answer] ?? '',
                hostContext: contextNote,
              }
            : {}),
        }
      : null,
    myRound,
    kicked: Boolean(playerId && !Object.prototype.hasOwnProperty.call(players, playerId)),
    fastestId,
    board,
    teamBoard,
    roomStats,
    missedQuestions,
  })
}

export async function POST(req: Request) {
  if (isBodyTooLarge(req, 120_000)) return bad('Request payload too large', 413)
  const b = await req.json().catch(() => ({}))
  const r = getStore()

  if (b.action === 'create') {
    const rl = await checkRateLimit(req, 'game_create', 20, 600)
    if (!rl.allowed) return bad('Too many rooms created. Please wait briefly.', 429)

    const code = String(randomInt(100000, 1000000))
    const host = crypto.randomUUID()
    const customQuestions =
      b.questions !== undefined ? sanitizeQuestions(b.questions) : undefined
    if (b.questions !== undefined && !customQuestions) {
      return bad('Invalid questions deck. Each slide needs valid options and an answer.')
    }
    const title =
      stripControlChars(String(b.title ?? '')).trim().slice(0, 80) || 'Surah Emoji Classics'
    const settings = sanitizeSettings(b.settings, DEFAULT_SETTINGS)

    const room: Room = {
      host,
      title,
      ...(customQuestions ? { questions: customQuestions } : {}),
      q: -1,
      phase: 'lobby',
      at: 0,
      revealAt: 0,
      extraSeconds: 0,
      settings,
      reactions: [],
    }
    const ok = await r.set(`game:${code}`, room, { ex: TTL, nx: true })
    if (!ok) return bad('Try again', 409)
    invalidateRoomCache(code)

    captureServerEvent('room_created', host, {
      code,
      title,
      custom_deck: Boolean(customQuestions),
      question_count: (customQuestions ?? QUESTIONS).length,
      seconds: settings.seconds,
      speed_scoring: settings.speedScoring,
      team_mode: settings.teamMode,
      team_count: settings.teamCount,
      max_players: settings.maxPlayers,
      allow_late_join: settings.allowLateJoin,
      auto_advance: settings.autoAdvance,
      leaderboard_seconds: settings.leaderboardSeconds,
      theme: settings.theme,
    })

    void recordRoomCreated({
      code,
      title,
      questionCount: (customQuestions ?? QUESTIONS).length,
      maxPlayers: settings.maxPlayers,
      teamMode: settings.teamMode,
      teamCount: settings.teamCount,
    })

    return Response.json({ code, host })
  }

  const code = normalizeCode(b.code)
  if (!code) return bad('Game not found', 404)

  const k = `game:${code}`
  const room = await r.get<Room>(k)
  if (!room) return bad('Game not found', 404)

  const settings = getRoomSettings(room)
  const roomQuestions = getRoomQuestions(room)

  if (HOST_ACTIONS.has(String(b.action ?? ''))) {
    const rl = await checkRateLimit(req, 'game_host', 120, 60)
    if (!rl.allowed) return bad('Too many host actions. Please wait briefly.', 429)
    if (!isValidHostToken(b.host, room.host)) return bad('Host only', 403)
  }

  if (b.action === 'settings') {
    if (!isValidHostToken(b.host, room.host)) return bad('Host only', 403)
    const nextSettings = sanitizeSettings(b, settings)
    await r.set(k, { ...room, settings: nextSettings }, { ex: TTL })
    invalidateRoomCache(code)
    return Response.json({ ok: true, settings: nextSettings })
  }

  if (b.action === 'react') {
    const rl = await checkRateLimit(req, 'game_react', 600, 60)
    if (!rl.allowed) return bad('Slow down with reactions for a moment.', 429)

    const normalizedEmoji = VALID_REACTIONS.get(String(b.emoji ?? '').trim())
    if (!normalizedEmoji) return bad('Invalid reaction')
    const now = Date.now()
    const kept = (room.reactions ?? []).filter(item => now - item.at <= 6000).slice(-19)
    const item: ReactionItem = { id: crypto.randomUUID(), emoji: normalizedEmoji, at: now }
    await r.set(k, { ...room, reactions: [...kept, item] }, { ex: TTL })
    invalidateRoomCache(code)
    captureServerEvent('reaction_sent', 'room', { code, emoji: normalizedEmoji })
    void recordChatOrReaction('react')
    return Response.json({ ok: true, reaction: item })
  }

  if (b.action === 'join') {
    const rl = await checkRateLimit(req, 'game_join', 1200, 600)
    if (!rl.allowed) return bad('Too many join attempts. Please wait briefly.', 429)

    if (room.closed) return bad('This session has been ended by the host', 410)
    if (room.phase === 'finished') return bad('This game has already finished')

    // Seamless seat reconnection for players who lost internet, took a call, or reopened their browser
    const existingId = typeof b.existingId === 'string' ? b.existingId.trim() : ''
    if (existingId && (await r.hexists(`${k}:names`, existingId))) {
      const [namesMap, avatarsMap, teamsMap] = await Promise.all([
        r.hgetall<Record<string, string>>(`${k}:names`),
        r.hgetall<Record<string, string>>(`${k}:avatars`),
        r.hgetall<Record<string, string>>(`${k}:teams`),
      ])
      const existingName = stripControlChars(String((namesMap ?? {})[existingId] ?? '')).trim() || 'Player'
      const existingAvatar = sanitizeAvatar((avatarsMap ?? {})[existingId] ?? 'crescent')
      const existingTeam = sanitizeTeam((teamsMap ?? {})[existingId])
      return Response.json({
        id: existingId,
        name: existingName,
        avatar: existingAvatar,
        team: existingTeam,
        reconnected: true,
      })
    }

    const name = stripControlChars(String(b.name ?? '')).trim().slice(0, 20)
    if (!name) return bad('Enter a name')
    if (room.phase !== 'lobby' && !settings.allowLateJoin) {
      return bad('Late joining is turned off for this game')
    }
    const playerCount = await r.hlen(`${k}:names`)
    if (playerCount >= settings.maxPlayers) {
      return bad(`Room is full (${settings.maxPlayers} players max)`)
    }

    const id = crypto.randomUUID()
    const avatar = sanitizeAvatar(b.avatar)
    let team = sanitizeTeam(b.team)

    if (settings.teamMode) {
      const activeTeamIds = getActiveTeams(settings.teamCount).map(t => t.id)
      if (!team || !activeTeamIds.includes(team)) {
        const existingTeams = (await r.hgetall<Record<string, string>>(`${k}:teams`)) ?? {}
        const counts = new Map<TeamId, number>(activeTeamIds.map(tid => [tid, 0]))
        for (const rawTeam of Object.values(existingTeams)) {
          const t = sanitizeTeam(rawTeam)
          if (t && counts.has(t)) counts.set(t, (counts.get(t) ?? 0) + 1)
        }
        team = [...activeTeamIds].sort(
          (a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0)
        )[0]
      }
    }

    await r.hset(`${k}:names`, { [id]: name })
    await r.hset(`${k}:avatars`, { [id]: avatar })
    await r.expire(`${k}:names`, TTL)
    await r.expire(`${k}:avatars`, TTL)
    if (team) {
      await r.hset(`${k}:teams`, { [id]: team })
      await r.expire(`${k}:teams`, TTL)
    }
    invalidateRoomCache(code)

    captureServerEvent('player_joined', id, {
      code,
      avatar,
      team: team ?? 'none',
      late_join: room.phase !== 'lobby',
      room_size: playerCount + 1,
    })

    void recordPlayerJoined({
      code,
      name,
      roomSize: playerCount + 1,
    })

    return Response.json({ id, avatar, team })
  }

  if (b.action === 'leave') {
    const rl = await checkRateLimit(req, 'game_join', 1200, 600)
    if (!rl.allowed) return bad('Too many requests. Please wait briefly.', 429)
    const targetId = String(b.id ?? '').trim()
    if (!targetId) return bad('Missing player id')
    await Promise.all([
      r.hdel(`${k}:names`, targetId),
      r.hdel(`${k}:avatars`, targetId),
      r.hdel(`${k}:teams`, targetId),
      r.hdel(`${k}:scores`, targetId),
      r.hdel(`${k}:prevScores`, targetId),
      r.hdel(`${k}:streaks`, targetId),
      r.hdel(`${k}:bestStreaks`, targetId),
      r.hdel(`${k}:correctCount`, targetId),
      r.hdel(`${k}:totalTimeMs`, targetId),
      r.hdel(`${k}:answeredCount`, targetId),
    ])
    invalidateRoomCache(code)
    captureServerEvent('player_left', targetId, { code })
    return Response.json({ ok: true })
  }

  if (b.action === 'close_room') {
    if (!isValidHostToken(b.host, room.host)) return bad('Host only', 403)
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
    ]
    for (let i = 0; i < roomQuestions.length; i += 1) {
      keysToDelete.push(`${k}:a${i}`, `${k}:pts${i}`, `${k}:times${i}`, `${k}:typed${i}`)
    }
    await r.del(...keysToDelete)
    await r.set(k, { ...room, closed: true, reactions: [] }, { ex: 60 })
    invalidateRoomCache(code)
    captureServerEvent('room_closed', room.host, { code })
    void recordRoomClosed(code)
    return Response.json({ ok: true })
  }

  if (b.action === 'update_questions') {
    if (!isValidHostToken(b.host, room.host)) return bad('Host only', 403)
    if (room.phase !== 'lobby') {
      return bad('Questions can only be edited in the waiting room.')
    }
    const nextQuestions = sanitizeQuestions(b.questions)
    if (!nextQuestions) return bad('Invalid questions deck.')
    const nextTitle =
      b.title !== undefined
        ? stripControlChars(String(b.title)).trim().slice(0, 80) || room.title
        : room.title
    await r.set(
      k,
      { ...room, questions: nextQuestions, title: nextTitle },
      { ex: TTL }
    )
    invalidateRoomCache(code)
    captureServerEvent('lobby_questions_updated', room.host, {
      code,
      total_questions: nextQuestions.length,
    })
    return Response.json({ ok: true, total: nextQuestions.length })
  }

  if (b.action === 'chat') {
    const rl = await checkRateLimit(req, 'game_chat', 300, 60)
    if (!rl.allowed) return bad('Slow down with chat messages for a moment.', 429)
    if (room.closed) return bad('This session has been ended.', 410)
    const timing = computeTiming(room, settings, roomQuestions, Date.now())
    if (timing.effectivePhase !== 'lobby' && timing.effectivePhase !== 'finished') {
      return bad('Chat is only open in the lobby and after the game.')
    }
    const text = stripControlChars(String(b.text ?? '')).trim().slice(0, 240)
    if (!text) return bad('Type a message first.')

    const replyToId = typeof b.replyToId === 'string' ? b.replyToId.trim() : ''
    let replyTo: ChatReplyRef | undefined
    if (replyToId) {
      const targetMsg = (room.chat ?? []).find(m => m.id === replyToId)
      if (targetMsg) {
        replyTo = {
          id: targetMsg.id,
          name: targetMsg.name,
          text: Array.from(targetMsg.text).slice(0, 100).join(''),
        }
      }
    }

    let senderId = ''
    let senderName = ''
    let senderAvatar: string | undefined
    let isHostSender = false
    if (isValidHostToken(b.host, room.host)) {
      const pid = String(b.id ?? '').trim()
      if (pid) {
        const [players, avatarsMap] = await Promise.all([
          r.hgetall<Record<string, string>>(`${k}:names`),
          r.hgetall<Record<string, string>>(`${k}:avatars`),
        ])
        const pMap = players ?? {}
        const aMap = avatarsMap ?? {}
        senderId = pid
        senderName = Object.prototype.hasOwnProperty.call(pMap, pid)
          ? stripControlChars(String(pMap[pid] ?? 'Host')).trim().slice(0, 20) || 'Host'
          : 'Host'
        senderAvatar = sanitizeAvatar(aMap[pid] ?? 'crescent')
      } else {
        senderId = 'host'
        senderName = 'Host'
        senderAvatar = 'crescent'
      }
      isHostSender = true
    } else {
      const pid = String(b.id ?? '').trim()
      if (!pid) return bad('Join the room first to chat.', 403)
      const [players, avatarsMap] = await Promise.all([
        r.hgetall<Record<string, string>>(`${k}:names`),
        r.hgetall<Record<string, string>>(`${k}:avatars`),
      ])
      const pMap = players ?? {}
      const aMap = avatarsMap ?? {}
      if (!Object.prototype.hasOwnProperty.call(pMap, pid)) {
        return bad('Join the room first to chat.', 403)
      }
      senderId = pid
      senderName = stripControlChars(String(pMap[pid] ?? 'Player')).trim().slice(0, 20) || 'Player'
      senderAvatar = sanitizeAvatar(aMap[pid] ?? 'crescent')
    }

    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      senderId,
      name: senderName,
      isHost: isHostSender,
      ...(senderAvatar ? { avatar: senderAvatar } : {}),
      text,
      at: Date.now(),
      ...(replyTo ? { replyTo } : {}),
    }
    const kept = (room.chat ?? []).slice(-59)
    await r.set(k, { ...room, chat: [...kept, msg] }, { ex: TTL })
    invalidateRoomCache(code)
    captureServerEvent('chat_message_sent', senderId, {
      code,
      is_host: isHostSender,
      is_reply: Boolean(replyTo),
    })
    void recordChatOrReaction('chat')
    return Response.json({ ok: true, message: msg })
  }

  if (b.action === 'kick') {
    if (!isValidHostToken(b.host, room.host)) return bad('Host only', 403)
    const targetId = String(b.playerId ?? '').trim()
    if (!targetId) return bad('Missing playerId')
    await Promise.all([
      r.hdel(`${k}:names`, targetId),
      r.hdel(`${k}:avatars`, targetId),
      r.hdel(`${k}:teams`, targetId),
      r.hdel(`${k}:scores`, targetId),
      r.hdel(`${k}:prevScores`, targetId),
      r.hdel(`${k}:streaks`, targetId),
      r.hdel(`${k}:bestStreaks`, targetId),
      r.hdel(`${k}:correctCount`, targetId),
      r.hdel(`${k}:totalTimeMs`, targetId),
      r.hdel(`${k}:answeredCount`, targetId),
    ])
    invalidateRoomCache(code)
    return Response.json({ ok: true })
  }

  if (b.action === 'extend_timer') {
    if (!isValidHostToken(b.host, room.host)) return bad('Host only', 403)
    const now = Date.now()
    const timing = computeTiming(room, settings, roomQuestions, now)
    if (timing.effectivePhase !== 'question' && timing.effectivePhase !== 'countdown') {
      return bad('Timer can only be extended during a question')
    }
    const nextExtra = Math.min(30, Math.max(0, room.extraSeconds ?? 0) + 10)
    await r.set(k, { ...room, extraSeconds: nextExtra, graceEndsAt: 0 }, { ex: TTL })
    invalidateRoomCache(code)
    return Response.json({ ok: true, extraSeconds: nextExtra })
  }

  if (b.action === 'reset_question') {
    if (!isValidHostToken(b.host, room.host)) return bad('Host only', 403)
    if (room.q < 0 || room.q >= roomQuestions.length) return bad('No active question to replay')
    const now = Date.now()
    const ptsMap = (await r.hgetall<Record<string, string>>(`${k}:pts${room.q}`)) ?? {}
    for (const [pid, rawPts] of Object.entries(ptsMap)) {
      const pts = Number(rawPts)
      if (pts > 0) {
        await r.hincrby(`${k}:scores`, pid, -pts)
        await r.hincrby(`${k}:correctCount`, pid, -1)
      }
    }
    await r.del(`${k}:a${room.q}`, `${k}:pts${room.q}`, `${k}:times${room.q}`, `${k}:typed${room.q}`)
    await r.set(
      k,
      { ...room, phase: 'countdown', at: now, revealAt: 0, leaderboardAt: 0, graceEndsAt: 0, extraSeconds: 0 },
      { ex: TTL }
    )
    invalidateRoomCache(code)
    return Response.json({ ok: true })
  }

  if (b.action === 'play_again') {
    if (!isValidHostToken(b.host, room.host)) return bad('Host only', 403)
    const priorUsedKeys = new Set<string>(room.usedKeys ?? [])
    // Also mark any questions shown in the previous round as used
    for (let i = 0; i < roomQuestions.length; i += 1) {
      if ((room.answeredQs ?? []).includes(i)) {
        const kStr = questionKeyOf(roomQuestions[i])
        if (kStr) priorUsedKeys.add(kStr)
      }
    }
    const extraExclude = Array.isArray(b.excludeKeys)
      ? b.excludeKeys.map((x: unknown) => String(x ?? '').trim()).filter(Boolean)
      : []
    const combinedExclude = Array.from(new Set([...priorUsedKeys, ...extraExclude]))

    const rawCustom =
      b.questions !== undefined ? sanitizeQuestions(b.questions) : undefined
    const filteredCustom = rawCustom
      ? rawCustom.filter(q => {
          const kStr = questionKeyOf(q)
          return !kStr || !priorUsedKeys.has(kStr)
        })
      : undefined
    const desiredCount = Math.min(15, Math.max(5, roomQuestions.length || 10))
    const nextQuestions =
      filteredCustom && filteredCustom.length > 0
        ? filteredCustom
        : generateQuestions({
            count: desiredCount,
            category: 'all',
            mode: 'mixed',
            excludeKeys: combinedExclude,
          })
    const keysToDelete = [
      `${k}:scores`,
      `${k}:prevScores`,
      `${k}:streaks`,
      `${k}:bestStreaks`,
      `${k}:correctCount`,
      `${k}:totalTimeMs`,
      `${k}:answeredCount`,
    ]
    for (let i = 0; i < roomQuestions.length; i += 1) {
      keysToDelete.push(`${k}:a${i}`, `${k}:pts${i}`, `${k}:times${i}`, `${k}:typed${i}`)
    }
    await r.del(...keysToDelete)
    await r.set(
      k,
      {
        ...room,
        title: stripControlChars(
          String(b.title ?? room.title ?? 'Mixed · All 114 Surahs')
        )
          .trim()
          .slice(0, 80),
        questions: nextQuestions,
        q: -1,
        phase: 'lobby',
        at: 0,
        revealAt: 0,
        leaderboardAt: 0,
        graceEndsAt: 0,
        extraSeconds: 0,
        usedKeys: combinedExclude.slice(-300),
        answeredQs: [],
        reactions: [],
      },
      { ex: TTL }
    )
    invalidateRoomCache(code)
    captureServerEvent('play_again_started', room.host, {
      code,
      question_count: nextQuestions.length,
    })
    return Response.json({ ok: true, usedKeysCount: combinedExclude.length })
  }

  if (b.action === 'end_timer') {
    if (!isValidHostToken(b.host, room.host)) return bad('Host only', 403)
    if (room.phase === 'question' || room.phase === 'countdown') {
      const qKey = questionKeyOf(roomQuestions[room.q])
      await r.set(
        k,
        {
          ...room,
          phase: 'reveal',
          revealAt: Date.now(),
          usedKeys: addUnique(room.usedKeys, qKey),
          answeredQs: addUniqueNum(room.answeredQs, room.q),
        },
        { ex: TTL }
      )
      invalidateRoomCache(code)
    }
    return Response.json({ ok: true })
  }

  if (b.action === 'next') {
    if (!isValidHostToken(b.host, room.host)) return bad('Host only', 403)
    invalidateRoomCache(code)
    const now = Date.now()
    const timing = computeTiming(room, settings, roomQuestions, now)

    if (timing.effectivePhase === 'lobby') {
      const players = (await r.hgetall<Record<string, string>>(`${k}:names`)) ?? {}
      const zeroMap: Record<string, number> = {}
      for (const id of Object.keys(players)) zeroMap[id] = 0
      if (Object.keys(zeroMap).length > 0) {
        await r.hset(`${k}:prevScores`, zeroMap)
        await r.expire(`${k}:prevScores`, TTL)
      }
      await r.set(
        k,
        { ...room, q: 0, phase: 'countdown', at: now, revealAt: 0, leaderboardAt: 0, graceEndsAt: 0, extraSeconds: 0 },
        { ex: TTL }
      )
      captureServerEvent('game_started', room.host, {
        code,
        players: Object.keys(players).length,
        total_questions: roomQuestions.length,
        team_mode: settings.teamMode,
      })
      return Response.json({ ok: true })
    }

    if (timing.effectivePhase === 'countdown') {
      await r.set(
        k,
        { ...room, phase: 'question', at: now, revealAt: 0, extraSeconds: 0 },
        { ex: TTL }
      )
      return Response.json({ ok: true })
    }

    if (timing.effectivePhase === 'question') {
      // Grace window: avoid skipping straight to reveal if Next arrives right as countdown finishes
      if (room.phase === 'countdown' && now - timing.questionStartAt < 1500) {
        await r.set(
          k,
          { ...room, phase: 'question', at: timing.questionStartAt, revealAt: 0 },
          { ex: TTL }
        )
        return Response.json({ ok: true })
      }
      const qKey = questionKeyOf(roomQuestions[room.q])
      await r.set(
        k,
        {
          ...room,
          phase: 'reveal',
          revealAt: now,
          usedKeys: addUnique(room.usedKeys, qKey),
          answeredQs: addUniqueNum(room.answeredQs, room.q),
        },
        { ex: TTL }
      )
      return Response.json({ ok: true })
    }

    if (timing.effectivePhase === 'reveal') {
      const answeredSet = new Set(room.answeredQs ?? [])
      const nextUnanswered = (() => {
        for (let idx = room.q + 1; idx < roomQuestions.length; idx += 1) {
          if (!answeredSet.has(idx)) return idx
        }
        return -1
      })()

      if (nextUnanswered === -1) {
        await r.set(
          k,
          { ...room, q: roomQuestions.length, phase: 'finished', revealAt: now },
          { ex: TTL }
        )
        const totalPlayers = await r.hlen(`${k}:names`)
        captureServerEvent('game_completed', room.host, {
          code,
          players: totalPlayers,
          total_questions: roomQuestions.length,
          team_mode: settings.teamMode,
        })
        void recordGameFinished(code)
        return Response.json({ ok: true })
      }
      if (!settings.showLeaderboard) {
        const players = (await r.hgetall<Record<string, string>>(`${k}:names`)) ?? {}
        const scores = (await r.hgetall<Record<string, number>>(`${k}:scores`)) ?? {}
        const snapshot: Record<string, number> = {}
        for (const id of Object.keys(players)) {
          snapshot[id] = Number(scores[id] ?? 0)
        }
        if (Object.keys(snapshot).length > 0) {
          await r.hset(`${k}:prevScores`, snapshot)
          await r.expire(`${k}:prevScores`, TTL)
        }
        await r.set(
          k,
          {
            ...room,
            q: nextUnanswered,
            phase: 'countdown',
            at: now,
            revealAt: 0,
            leaderboardAt: 0,
            graceEndsAt: 0,
            extraSeconds: 0,
          },
          { ex: TTL }
        )
        return Response.json({ ok: true })
      }
      await r.set(
        k,
        { ...room, phase: 'leaderboard', revealAt: room.revealAt || now, leaderboardAt: now },
        { ex: TTL }
      )
      return Response.json({ ok: true })
    }

    if (timing.effectivePhase === 'leaderboard') {
      const answeredSet = new Set(room.answeredQs ?? [])
      let nextUnanswered = -1
      for (let idx = room.q + 1; idx < roomQuestions.length; idx += 1) {
        if (!answeredSet.has(idx)) {
          nextUnanswered = idx
          break
        }
      }
      if (nextUnanswered === -1) {
        await r.set(
          k,
          { ...room, q: roomQuestions.length, phase: 'finished', revealAt: now },
          { ex: TTL }
        )
        const totalPlayers = await r.hlen(`${k}:names`)
        captureServerEvent('game_completed', room.host, {
          code,
          players: totalPlayers,
          total_questions: roomQuestions.length,
          team_mode: settings.teamMode,
        })
        void recordGameFinished(code)
        return Response.json({ ok: true })
      }
      const players = (await r.hgetall<Record<string, string>>(`${k}:names`)) ?? {}
      const scores = (await r.hgetall<Record<string, number>>(`${k}:scores`)) ?? {}
      const snapshot: Record<string, number> = {}
      for (const id of Object.keys(players)) {
        snapshot[id] = Number(scores[id] ?? 0)
      }
      if (Object.keys(snapshot).length > 0) {
        await r.hset(`${k}:prevScores`, snapshot)
        await r.expire(`${k}:prevScores`, TTL)
      }
      await r.set(
        k,
        {
          ...room,
          q: nextUnanswered,
          phase: 'countdown',
          at: now,
          revealAt: 0,
          leaderboardAt: 0,
          graceEndsAt: 0,
          extraSeconds: 0,
        },
        { ex: TTL }
      )
      return Response.json({ ok: true })
    }

    return Response.json({ ok: true })
  }

  if (b.action === 'prev') {
    if (!isValidHostToken(b.host, room.host)) return bad('Host only', 403)
    invalidateRoomCache(code)
    const now = Date.now()
    const timing = computeTiming(room, settings, roomQuestions, now)

    if (timing.effectivePhase === 'lobby') {
      return Response.json({ ok: true })
    }

    if (timing.effectivePhase === 'finished') {
      await r.set(
        k,
        {
          ...room,
          q: Math.max(0, roomQuestions.length - 1),
          phase: 'reveal',
          revealAt: now,
        },
        { ex: TTL }
      )
      return Response.json({ ok: true })
    }

    if (timing.effectivePhase === 'leaderboard') {
      await r.set(
        k,
        { ...room, phase: 'reveal', revealAt: room.revealAt || now },
        { ex: TTL }
      )
      return Response.json({ ok: true })
    }

    if (room.q > 0) {
      await r.set(
        k,
        { ...room, q: room.q - 1, phase: 'reveal', revealAt: now },
        { ex: TTL }
      )
      return Response.json({ ok: true })
    }

    await r.set(
      k,
      { ...room, q: -1, phase: 'lobby', at: 0, revealAt: 0, extraSeconds: 0 },
      { ex: TTL }
    )
    return Response.json({ ok: true })
  }

  if (b.action === 'answer') {
    const rl = await checkRateLimit(req, 'game_answer', 1500, 60)
    if (!rl.allowed) return bad('Too many answer attempts. Please wait briefly.', 429)
    const q = roomQuestions[room.q]
    const now = Date.now()
    const timing = computeTiming(room, settings, roomQuestions, now)
    if (!q || timing.effectivePhase !== 'question') return bad('Time is up')
    const took = Math.max(0, (now - timing.questionStartAt) / 1000)
    const naturalEnd = timing.questionStartAt + timing.totalSeconds * 1000
    const effectiveEnd =
      room.graceEndsAt && room.graceEndsAt > 0
        ? Math.min(naturalEnd, room.graceEndsAt)
        : naturalEnd
    if (now > effectiveEnd) return bad('Time is up')

    const playerId = String(b.id ?? '')
    if (!(await r.hexists(`${k}:names`, playerId))) return bad('Join first', 403)

    let choice: number
    let correct: boolean
    let typedText: string | null = null

    if (q.type === 'type-answer') {
      typedText = String(b.textAnswer ?? '').trim().slice(0, 60)
      if (!typedText) return bad('Type your answer first')
      const candidates = q.acceptedAnswers && q.acceptedAnswers.length > 0
        ? q.acceptedAnswers
        : [q.options[q.answer] ?? '']
      correct = isTypedAnswerMatch(typedText, candidates)
      choice = correct ? 0 : -1
    } else {
      choice = Number(b.choice)
      if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) {
        return bad('Invalid choice')
      }
      correct = choice === q.answer
    }

    if (!(await r.hsetnx(`${k}:a${room.q}`, playerId, choice))) return bad('Already answered')
    await r.expire(`${k}:a${room.q}`, TTL)
    if (typedText !== null) {
      await r.hset(`${k}:typed${room.q}`, { [playerId]: typedText })
      await r.expire(`${k}:typed${room.q}`, TTL)
    }

    const points = correct
      ? settings.speedScoring
        ? Math.max(500, Math.round(1000 * (1 - took / timing.totalSeconds / 2)))
        : 1000
      : 0

    const ms = Math.max(1, Math.round(now - timing.questionStartAt))
    await r.hset(`${k}:pts${room.q}`, { [playerId]: points })
    await r.expire(`${k}:pts${room.q}`, TTL)
    await r.hincrby(`${k}:answeredCount`, playerId, 1)
    await r.hincrby(`${k}:totalTimeMs`, playerId, ms)
    await r.expire(`${k}:answeredCount`, TTL)
    await r.expire(`${k}:totalTimeMs`, TTL)

    if (correct) {
      await r.hincrby(`${k}:scores`, playerId, points)
      await r.hincrby(`${k}:correctCount`, playerId, 1)
      const nextStreak = await r.hincrby(`${k}:streaks`, playerId, 1)
      const prevBest = Number(
        ((await r.hgetall<Record<string, number>>(`${k}:bestStreaks`)) ?? {})[playerId] ?? 0
      )
      if (nextStreak > prevBest) {
        await r.hset(`${k}:bestStreaks`, { [playerId]: nextStreak })
      }
      await r.hset(`${k}:times${room.q}`, { [playerId]: ms })
      await Promise.all([
        r.expire(`${k}:scores`, TTL),
        r.expire(`${k}:correctCount`, TTL),
        r.expire(`${k}:streaks`, TTL),
        r.expire(`${k}:bestStreaks`, TTL),
        r.expire(`${k}:times${room.q}`, TTL),
      ])
    } else {
      await r.hset(`${k}:streaks`, { [playerId]: 0 })
      await r.expire(`${k}:streaks`, TTL)
    }

    captureServerEvent('question_answered', playerId, {
      code,
      question_index: room.q,
      correct,
      points,
      took_seconds: Number(took.toFixed(2)),
      quiz_type: q.type ?? 'classic',
    })

    void recordAnswerSubmitted({
      code,
      correct,
      quizType: q.type ?? 'classic',
    })

    const [answeredCount, totalPlayers] = await Promise.all([
      r.hlen(`${k}:a${room.q}`),
      r.hlen(`${k}:names`),
    ])
    const qKey = questionKeyOf(q)
    const nextUsed = addUnique(room.usedKeys, qKey)
    const nextAnsweredQs = addUniqueNum(room.answeredQs, room.q)
    if (totalPlayers > 0 && answeredCount >= totalPlayers) {
      await r.set(
        k,
        {
          ...room,
          phase: 'reveal',
          revealAt: now,
          graceEndsAt: 0,
          usedKeys: nextUsed,
          answeredQs: nextAnsweredQs,
        },
        { ex: TTL }
      )
    } else if (
      totalPlayers >= 2 &&
      answeredCount / totalPlayers >= 0.8 &&
      !(room.graceEndsAt && room.graceEndsAt > 0)
    ) {
      const naturalEndMs = timing.questionStartAt + timing.totalSeconds * 1000
      const graceEnd = Math.min(naturalEndMs, now + GRACE_SECONDS * 1000)
      await r.set(
        k,
        {
          ...room,
          ...(graceEnd < naturalEndMs - 500 ? { graceEndsAt: graceEnd } : {}),
          usedKeys: nextUsed,
          answeredQs: nextAnsweredQs,
        },
        { ex: TTL }
      )
    } else if (
      nextUsed.length !== (room.usedKeys?.length ?? 0) ||
      nextAnsweredQs.length !== (room.answeredQs?.length ?? 0)
    ) {
      await r.set(
        k,
        { ...room, usedKeys: nextUsed, answeredQs: nextAnsweredQs },
        { ex: TTL }
      )
    }
    invalidateRoomCache(code)

    return Response.json({ ok: true, points, correct })
  }

  return bad('Unknown action')
}
