import { captureServerEvent } from '@/lib/analytics/posthog-server'
import { QUESTIONS } from '@/lib/game/questions'
import { checkRateLimit } from '@/lib/game/ratelimit'
import { TEAMS, TeamId } from '@/lib/game/session'
import { getStore } from '@/lib/game/store'
import { ALL_QUIZ_TYPES, QuizQuestion, QuizType, lookupSurahContext } from '@/lib/game/surahs'

const VALID_TYPES = new Set<string>(ALL_QUIZ_TYPES)

export const dynamic = 'force-dynamic'

export type Phase = 'lobby' | 'question' | 'reveal' | 'leaderboard' | 'finished'

export type RoomSettings = {
  seconds: 10 | 15 | 20 | 30
  speedScoring: boolean
  showLeaderboard: boolean
  teamMode: boolean
  teamCount: 2 | 3 | 4
  allowLateJoin: boolean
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
  settings?: Partial<RoomSettings>
  reactions?: ReactionItem[]
}

const TTL = 7200
const DEFAULT_SETTINGS: RoomSettings = {
  seconds: 20,
  speedScoring: true,
  showLeaderboard: true,
  teamMode: false,
  teamCount: 2,
  allowLateJoin: true,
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
const VALID_TEAMS = new Set<TeamId>(['cobalt', 'coral', 'emerald', 'marigold'])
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
  teamCount:
    room.settings?.teamCount === 3 || room.settings?.teamCount === 4
      ? room.settings.teamCount
      : 2,
  allowLateJoin: room.settings?.allowLateJoin !== false,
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

function sanitizeQuestions(input: unknown): QuizQuestion[] | null {
  if (!Array.isArray(input) || input.length === 0) return null
  const out: QuizQuestion[] = []
  for (const raw of input.slice(0, 50)) {
    if (!raw || typeof raw !== 'object') return null
    const obj = raw as Record<string, unknown>
    const clue = String(obj.clue ?? '').trim().slice(0, 24) || '📖'
    const prompt = String(obj.prompt ?? 'Which Surah matches this clue?').trim().slice(0, 140)
    const rawOptions = Array.isArray(obj.options) ? obj.options : []
    const options = rawOptions
      .slice(0, 4)
      .map(o => String(o ?? '').trim().slice(0, 40))
      .filter(Boolean)
    const answer = Number(obj.answer)
    if (options.length < 2 || !Number.isInteger(answer) || answer < 0 || answer >= options.length) {
      return null
    }
    const explanation = String(obj.explanation ?? '').trim().slice(0, 260)
    const rawType = String(obj.type ?? '').trim()
    const type = VALID_TYPES.has(rawType) ? (rawType as QuizType) : undefined
    const clues = Array.isArray(obj.clues)
      ? obj.clues.slice(0, 4).map(c => String(c ?? '').trim().slice(0, 12)).filter(Boolean)
      : undefined
    const arabic = String(obj.arabic ?? '').trim().slice(0, 360) || undefined
    const translation = String(obj.translation ?? '').trim().slice(0, 360) || undefined
    const hint = String(obj.hint ?? '').trim().slice(0, 140) || undefined
    const rawAudio = String(obj.audioUrl ?? '').trim()
    const audioUrl = rawAudio.startsWith('https://') ? rawAudio.slice(0, 300) : undefined

    out.push({
      ...(type ? { type } : {}),
      clue,
      ...(clues && clues.length > 0 ? { clues } : {}),
      prompt,
      ...(arabic ? { arabic } : {}),
      ...(translation ? { translation } : {}),
      ...(hint ? { hint } : {}),
      ...(audioUrl ? { audioUrl } : {}),
      options,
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
  const rawTeams = Number(obj.teamCount)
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
      rawTeams === 2 || rawTeams === 3 || rawTeams === 4
        ? rawTeams
        : fallback.teamCount,
    allowLateJoin:
      typeof obj.allowLateJoin === 'boolean' ? obj.allowLateJoin : fallback.allowLateJoin,
  }
}

export async function GET(req: Request) {
  const u = new URL(req.url).searchParams
  const code = normalizeCode(u.get('code'))
  const playerId = u.get('playerId')?.trim() || ''
  if (!code) return bad('Game not found', 404)

  const r = getStore()
  const k = `game:${code}`
  const room = await r.get<Room>(k)
  if (!room) return bad('Game not found', 404)

  const settings = getRoomSettings(room)
  const roomQuestions = getRoomQuestions(room)
  const players = (await r.hgetall<Record<string, string>>(`${k}:names`)) ?? {}
  const avatars = (await r.hgetall<Record<string, string>>(`${k}:avatars`)) ?? {}
  const teams = (await r.hgetall<Record<string, string>>(`${k}:teams`)) ?? {}
  const scores = (await r.hgetall<Record<string, number>>(`${k}:scores`)) ?? {}
  const prevScores = (await r.hgetall<Record<string, number>>(`${k}:prevScores`)) ?? {}

  const q = roomQuestions[room.q]
  const now = Date.now()
  const timeUp = Boolean(q && now >= room.at + settings.seconds * 1000)

  const effectivePhase: Phase =
    room.phase === 'question' && timeUp ? 'reveal' : room.phase

  const answered = q ? await r.hlen(`${k}:a${room.q}`) : 0
  const showAnswer = Boolean(q && (effectivePhase === 'reveal' || effectivePhase === 'leaderboard'))

  let counts: number[] | null = null
  let fastestId: string | null = null
  let myRound: { choice: number | null; points: number; correct: boolean } | null = null

  if (q && (showAnswer || playerId)) {
    const answersMap = (await r.hgetall<Record<string, string>>(`${k}:a${room.q}`)) ?? {}
    if (showAnswer) {
      counts = q.options.map(() => 0)
      for (const rawChoice of Object.values(answersMap)) {
        const idx = Number(rawChoice)
        if (Number.isInteger(idx) && idx >= 0 && idx < counts.length) {
          counts[idx] += 1
        }
      }
      const timesMap = (await r.hgetall<Record<string, string>>(`${k}:times${room.q}`)) ?? {}
      let bestMs = Infinity
      for (const [id, rawMs] of Object.entries(timesMap)) {
        const ms = Number(rawMs)
        if (Number.isFinite(ms) && ms > 0 && ms < bestMs) {
          bestMs = ms
          fastestId = id
        }
      }
    }
    if (playerId && Object.prototype.hasOwnProperty.call(players, playerId)) {
      const ptsMap = (await r.hgetall<Record<string, string>>(`${k}:pts${room.q}`)) ?? {}
      const hasAnswered = Object.prototype.hasOwnProperty.call(answersMap, playerId)
      const choice = hasAnswered ? Number(answersMap[playerId]) : null
      const points = hasAnswered ? Number(ptsMap[playerId] ?? 0) : 0
      myRound = {
        choice,
        points,
        correct: choice === q.answer,
      }
    }
  }

  const board = Object.entries(players)
    .map(([id, name]) => {
      const score = Number(scores[id] ?? 0)
      const prevScore = Number(prevScores[id] ?? 0)
      const team = sanitizeTeam(teams[id])
      return {
        id,
        name: String(name),
        avatar: sanitizeAvatar(avatars[id]),
        team,
        score,
        prevScore,
        delta: Math.max(0, score - prevScore),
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

  const reactions = (room.reactions ?? []).filter(item => now - item.at <= 6000).slice(-14)

  const contextNote = showAnswer && q
    ? q.explanation || lookupSurahContext(q.options[q.answer] ?? '')?.summary || null
    : null

  return Response.json({
    title: room.title ?? 'Surah Emoji Classics',
    q: room.q,
    phase: effectivePhase,
    total: roomQuestions.length,
    left:
      q && effectivePhase === 'question'
        ? Math.max(0, Math.ceil((room.at + settings.seconds * 1000 - now) / 1000))
        : 0,
    answered,
    settings,
    reactions,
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
          context: contextNote,
        }
      : null,
    myRound,
    fastestId,
    board,
    teamBoard,
  })
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}))
  const r = getStore()

  if (b.action === 'create') {
    const rl = await checkRateLimit(req, 'game_create', 20, 600)
    if (!rl.allowed) return bad('Too many rooms created. Please wait briefly.', 429)

    const code = String(Math.floor(100000 + Math.random() * 900000))
    const host = crypto.randomUUID()
    const customQuestions =
      b.questions !== undefined ? sanitizeQuestions(b.questions) : undefined
    if (b.questions !== undefined && !customQuestions) {
      return bad('Invalid questions deck. Each slide needs 2–4 options and a valid answer.')
    }
    const title = String(b.title ?? '').trim().slice(0, 80) || 'Surah Emoji Classics'
    const settings = sanitizeSettings(b.settings, DEFAULT_SETTINGS)

    const room: Room = {
      host,
      title,
      ...(customQuestions ? { questions: customQuestions } : {}),
      q: -1,
      phase: 'lobby',
      at: 0,
      revealAt: 0,
      settings,
      reactions: [],
    }
    const ok = await r.set(`game:${code}`, room, { ex: TTL, nx: true })
    if (!ok) return bad('Try again', 409)

    captureServerEvent('room_created', host, {
      code,
      title,
      custom_deck: Boolean(customQuestions),
      question_count: (customQuestions ?? QUESTIONS).length,
      seconds: settings.seconds,
      speed_scoring: settings.speedScoring,
      team_mode: settings.teamMode,
      team_count: settings.teamCount,
      allow_late_join: settings.allowLateJoin,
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

  if (b.action === 'settings') {
    if (b.host !== room.host) return bad('Host only', 403)
    if (room.phase !== 'lobby') return bad('Settings can only be changed in the lobby')
    const nextSettings = sanitizeSettings(b, settings)
    await r.set(k, { ...room, settings: nextSettings }, { ex: TTL })
    return Response.json({ ok: true, settings: nextSettings })
  }

  if (b.action === 'react') {
    const rl = await checkRateLimit(req, 'game_react', 60, 60)
    if (!rl.allowed) return bad('Slow down with reactions for a moment.', 429)

    const normalizedEmoji = VALID_REACTIONS.get(String(b.emoji ?? '').trim())
    if (!normalizedEmoji) return bad('Invalid reaction')
    const now = Date.now()
    const kept = (room.reactions ?? []).filter(item => now - item.at <= 6000).slice(-19)
    const item: ReactionItem = { id: crypto.randomUUID(), emoji: normalizedEmoji, at: now }
    await r.set(k, { ...room, reactions: [...kept, item] }, { ex: TTL })
    return Response.json({ ok: true, reaction: item })
  }

  if (b.action === 'join') {
    const rl = await checkRateLimit(req, 'game_join', 60, 600)
    if (!rl.allowed) return bad('Too many join attempts. Please wait briefly.', 429)

    const name = String(b.name ?? '').trim().slice(0, 20)
    if (!name) return bad('Enter a name')
    if (room.phase === 'finished') return bad('This game has already finished')
    if (room.phase !== 'lobby' && !settings.allowLateJoin) {
      return bad('Late joining is turned off for this game')
    }
    const playerCount = await r.hlen(`${k}:names`)
    if (playerCount >= 50) return bad('Room is full')

    const id = crypto.randomUUID()
    const avatar = sanitizeAvatar(b.avatar)
    let team = sanitizeTeam(b.team)

    // Auto-balance team assignment across active teams when team mode is enabled
    if (settings.teamMode) {
      const activeTeamIds = TEAMS.slice(0, settings.teamCount).map(t => t.id)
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

    captureServerEvent('player_joined', id, {
      code,
      avatar,
      team: team ?? 'none',
      late_join: room.phase !== 'lobby',
      room_size: playerCount + 1,
    })

    return Response.json({ id, avatar, team })
  }

  if (b.action === 'end_timer') {
    if (b.host !== room.host) return bad('Host only', 403)
    if (room.phase === 'question') {
      await r.set(k, { ...room, phase: 'reveal', revealAt: Date.now() }, { ex: TTL })
    }
    return Response.json({ ok: true })
  }

  if (b.action === 'next') {
    if (b.host !== room.host) return bad('Host only', 403)
    const now = Date.now()
    const q = roomQuestions[room.q]
    const effectivePhase: Phase =
      room.phase === 'question' && q && now >= room.at + settings.seconds * 1000
        ? 'reveal'
        : room.phase

    if (effectivePhase === 'lobby') {
      const players = (await r.hgetall<Record<string, string>>(`${k}:names`)) ?? {}
      const zeroMap: Record<string, number> = {}
      for (const id of Object.keys(players)) zeroMap[id] = 0
      if (Object.keys(zeroMap).length > 0) {
        await r.hset(`${k}:prevScores`, zeroMap)
        await r.expire(`${k}:prevScores`, TTL)
      }
      await r.set(k, { ...room, q: 0, phase: 'question', at: now, revealAt: 0 }, { ex: TTL })
      captureServerEvent('game_started', room.host, {
        code,
        players: Object.keys(players).length,
        total_questions: roomQuestions.length,
        team_mode: settings.teamMode,
      })
      return Response.json({ ok: true })
    }

    if (effectivePhase === 'question') {
      await r.set(k, { ...room, phase: 'reveal', revealAt: now }, { ex: TTL })
      return Response.json({ ok: true })
    }

    if (effectivePhase === 'reveal') {
      if (room.q + 1 >= roomQuestions.length) {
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
          { ...room, q: room.q + 1, phase: 'question', at: now, revealAt: 0 },
          { ex: TTL }
        )
        return Response.json({ ok: true })
      }
      await r.set(
        k,
        { ...room, phase: 'leaderboard', revealAt: room.revealAt || now },
        { ex: TTL }
      )
      return Response.json({ ok: true })
    }

    if (effectivePhase === 'leaderboard') {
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
        { ...room, q: room.q + 1, phase: 'question', at: now, revealAt: 0 },
        { ex: TTL }
      )
      return Response.json({ ok: true })
    }

    return Response.json({ ok: true })
  }

  if (b.action === 'answer') {
    const q = roomQuestions[room.q]
    const now = Date.now()
    const took = (now - room.at) / 1000
    if (!q || room.phase !== 'question' || took > settings.seconds) return bad('Time is up')
    const choice = Number(b.choice)
    if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) {
      return bad('Invalid choice')
    }
    const playerId = String(b.id ?? '')
    if (!(await r.hexists(`${k}:names`, playerId))) return bad('Join first', 403)
    if (!(await r.hsetnx(`${k}:a${room.q}`, playerId, choice))) return bad('Already answered')
    await r.expire(`${k}:a${room.q}`, TTL)

    const correct = choice === q.answer
    const points = correct
      ? settings.speedScoring
        ? Math.round(1000 * (1 - took / settings.seconds / 2))
        : 1000
      : 0

    await r.hset(`${k}:pts${room.q}`, { [playerId]: points })
    await r.expire(`${k}:pts${room.q}`, TTL)

    if (points > 0) {
      await r.hincrby(`${k}:scores`, playerId, points)
      await r.expire(`${k}:scores`, TTL)
      await r.hset(`${k}:times${room.q}`, { [playerId]: Math.max(1, Math.round(now - room.at)) })
      await r.expire(`${k}:times${room.q}`, TTL)
    }

    captureServerEvent('question_answered', playerId, {
      code,
      question_index: room.q,
      correct,
      points,
      took_seconds: Number(took.toFixed(2)),
    })

    const [answeredCount, totalPlayers] = await Promise.all([
      r.hlen(`${k}:a${room.q}`),
      r.hlen(`${k}:names`),
    ])
    if (totalPlayers > 0 && answeredCount >= totalPlayers) {
      await r.set(k, { ...room, phase: 'reveal', revealAt: now }, { ex: TTL })
    }

    return Response.json({ ok: true, points, correct })
  }

  return bad('Unknown action')
}
