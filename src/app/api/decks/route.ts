import { captureServerEvent } from '@/lib/analytics/posthog-server'
import { QUESTIONS } from '@/lib/game/questions'
import {
  checkRateLimit,
  isBodyTooLarge,
  sanitizeAudioUrl,
  stripControlChars,
} from '@/lib/game/ratelimit'
import { getStore } from '@/lib/game/store'
import { ALL_QUIZ_TYPES, QuizQuestion, QuizType, generateQuestions } from '@/lib/game/surahs'

const VALID_TYPES = new Set<string>(ALL_QUIZ_TYPES)

export const dynamic = 'force-dynamic'

export type SavedDeck = {
  id: string
  title: string
  questions: QuizQuestion[]
  settings: {
    seconds: 10 | 15 | 20 | 30
    speedScoring: boolean
    showLeaderboard: boolean
    teamMode: boolean
    allowLateJoin: boolean
  }
  updatedAt: string
}

const DECKS_KEY = 'decks:saved'
const MAX_DECKS = 40
const DECK_TTL = 60 * 60 * 24 * 30 // 30 days
const bad = (error: string, status = 400) => Response.json({ error }, { status })

function seedDecks(): SavedDeck[] {
  return [
    {
      id: 'starter-classics',
      title: 'Surah Emoji Classics',
      questions: QUESTIONS.map(q => ({
        clue: q.clue,
        prompt: 'Which Surah matches this clue?',
        options: [...q.options],
        answer: q.answer,
      })),
      settings: {
        seconds: 20,
        speedScoring: true,
        showLeaderboard: true,
        teamMode: false,
        allowLateJoin: true,
      },
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'starter-juz-amma',
      title: 'Juz Amma Quickfire',
      questions: generateQuestions({ count: 8, category: 'juz-amma', mode: 'mixed' }),
      settings: {
        seconds: 15,
        speedScoring: true,
        showLeaderboard: true,
        teamMode: true,
        allowLateJoin: true,
      },
      updatedAt: new Date().toISOString(),
    },
  ]
}

async function loadDecks(): Promise<SavedDeck[]> {
  const store = getStore()
  const existing = await store.get<SavedDeck[]>(DECKS_KEY)
  if (Array.isArray(existing) && existing.length > 0) return existing
  const seeded = seedDecks()
  await store.set(DECKS_KEY, seeded, { ex: DECK_TTL })
  return seeded
}

export async function GET() {
  const decks = await loadDecks()
  return Response.json({ decks })
}

export async function POST(req: Request) {
  if (isBodyTooLarge(req, 120_000)) return bad('Request payload too large', 413)
  const rl = await checkRateLimit(req, 'decks_save', 30, 600)
  if (!rl.allowed) return bad('Too many deck saves. Please wait a minute.', 429)

  const body = await req.json().catch(() => ({}))
  const title = stripControlChars(String(body.title ?? '')).trim().slice(0, 80)
  if (!title) return bad('Enter a deck title before saving.')

  const rawQuestions = Array.isArray(body.questions) ? body.questions : []
  const questions: QuizQuestion[] = []
  for (const raw of rawQuestions.slice(0, 50)) {
    if (!raw || typeof raw !== 'object') continue
    const obj = raw as Record<string, unknown>
    const options = Array.isArray(obj.options)
      ? obj.options.slice(0, 4).map(o => String(o ?? '').trim().slice(0, 40)).filter(Boolean)
      : []
    const answer = Number(obj.answer)
    if (options.length < 2 || !Number.isInteger(answer) || answer < 0 || answer >= options.length) {
      return bad('Each slide needs at least 2 options and a valid correct answer.')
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
    const audioUrl = sanitizeAudioUrl(obj.audioUrl)

    questions.push({
      ...(type ? { type } : {}),
      clue: String(obj.clue ?? '📖').trim().slice(0, 24) || '📖',
      ...(clues && clues.length > 0 ? { clues } : {}),
      prompt: String(obj.prompt ?? 'Which Surah matches this clue?').trim().slice(0, 140),
      ...(arabic ? { arabic } : {}),
      ...(translation ? { translation } : {}),
      ...(hint ? { hint } : {}),
      ...(audioUrl ? { audioUrl } : {}),
      options,
      answer,
      ...(explanation ? { explanation } : {}),
    })
  }
  if (questions.length === 0) return bad('Add at least 1 slide before saving.')

  const rawSettings = (body.settings ?? {}) as Record<string, unknown>
  const rawSec = Number(rawSettings.seconds)
  const deck: SavedDeck = {
    id: crypto.randomUUID(),
    title,
    questions,
    settings: {
      seconds:
        rawSec === 10 || rawSec === 15 || rawSec === 20 || rawSec === 30
          ? rawSec
          : 20,
      speedScoring: rawSettings.speedScoring !== false,
      showLeaderboard: rawSettings.showLeaderboard !== false,
      teamMode: rawSettings.teamMode === true,
      allowLateJoin: rawSettings.allowLateJoin !== false,
    },
    updatedAt: new Date().toISOString(),
  }

  const store = getStore()
  const current = await loadDecks()
  const next = [deck, ...current].slice(0, MAX_DECKS)
  await store.set(DECKS_KEY, next, { ex: DECK_TTL })

  captureServerEvent('deck_saved', deck.id, {
    title: deck.title,
    slide_count: deck.questions.length,
    team_mode: deck.settings.teamMode,
  })

  return Response.json({ ok: true, deck })
}

export async function DELETE(req: Request) {
  const rl = await checkRateLimit(req, 'decks_delete', 20, 600)
  if (!rl.allowed) return bad('Too many delete requests. Please wait a minute.', 429)
  const id = new URL(req.url).searchParams.get('id')?.trim()
  if (!id) return bad('Missing deck id.')
  if (id.startsWith('starter-')) return bad('Starter decks cannot be deleted.', 403)
  const store = getStore()
  const current = await loadDecks()
  const next = current.filter(d => d.id !== id)
  await store.set(DECKS_KEY, next, { ex: DECK_TTL })
  return Response.json({ ok: true })
}
