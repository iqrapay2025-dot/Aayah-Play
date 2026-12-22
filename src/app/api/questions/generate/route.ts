import { captureServerEvent } from '@/lib/analytics/posthog-server'
import { fetchVerifiedLiveAyahs } from '@/lib/game/quran-api'
import { checkRateLimit, isBodyTooLarge } from '@/lib/game/ratelimit'
import {
  ALL_QUIZ_TYPES,
  GeneratorCategory,
  GeneratorMode,
  SURAHS,
  SurahMeta,
  generateQuestions,
} from '@/lib/game/surahs'

export const dynamic = 'force-dynamic'

const VALID_CATEGORIES = new Set<GeneratorCategory>([
  'all',
  'juz-amma',
  'animals',
  'nature',
  'prophets',
  'makki',
  'madani',
])
const VALID_MODES = new Set<GeneratorMode>(['mixed', ...ALL_QUIZ_TYPES])

async function loadExternalSurahsIfRequested(source?: string | null): Promise<SurahMeta[]> {
  if (source !== 'alquran') return SURAHS
  try {
    const res = await fetch('https://api.alquran.cloud/v1/surah', {
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return SURAHS
    const json = (await res.json()) as {
      data?: Array<{
        number: number
        englishName: string
        englishNameTranslation: string
        numberOfAyahs: number
        revelationType: string
      }>
    }
    if (!Array.isArray(json.data) || json.data.length !== 114) return SURAHS
    return SURAHS.map((local, idx) => {
      const ext = json.data?.[idx]
      if (!ext || ext.number !== local.number) return local
      return {
        ...local,
        english: ext.englishNameTranslation || local.english,
        verses: ext.numberOfAyahs || local.verses,
        revelation: ext.revelationType === 'Medinan' ? 'Madani' : 'Makki',
      }
    })
  } catch {
    return SURAHS
  }
}

function sanitizeExcludeKeys(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  return input
    .slice(0, 300)
    .map(item => String(item ?? '').trim().slice(0, 64))
    .filter(Boolean)
}

async function handleGenerate(
  req: Request,
  rawCount: number,
  rawCategory: GeneratorCategory,
  rawMode: GeneratorMode,
  source: string | null,
  excludeKeys: string[]
) {
  const rl = await checkRateLimit(req, 'questions_gen', 60, 600)
  if (!rl.allowed) {
    return Response.json(
      { error: 'Too many generation requests. Please pause briefly.' },
      { status: 429 }
    )
  }

  const count = Number.isFinite(rawCount) ? Math.max(1, Math.min(50, Math.floor(rawCount))) : 10
  const category: GeneratorCategory = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'all'
  const mode: GeneratorMode = VALID_MODES.has(rawMode) ? rawMode : 'mixed'

  const sourceList = await loadExternalSurahsIfRequested(source)
  const needsLiveAyahs =
    mode === 'mixed' ||
    mode === 'ayah-clue' ||
    mode === 'audio-guess' ||
    mode === 'fill-blank' ||
    mode === 'next-ayah'
  const filteredForLive =
    category === 'juz-amma'
      ? sourceList.filter(s => s.juz === 30)
      : category === 'makki'
        ? sourceList.filter(s => s.revelation === 'Makki')
        : category === 'madani'
          ? sourceList.filter(s => s.revelation === 'Madani')
          : category !== 'all'
            ? sourceList.filter(s => s.tags.includes(category))
            : sourceList
  const extraAyahs = needsLiveAyahs
    ? await fetchVerifiedLiveAyahs(
        filteredForLive.length > 0 ? filteredForLive : sourceList,
        count
      )
    : []
  const questions = generateQuestions({
    count,
    category,
    mode,
    sourceList,
    excludeKeys,
    extraAyahs,
  })
  const questionKeys = questions
    .map(q => q.key)
    .filter((k): k is string => typeof k === 'string' && k.length > 0)

  captureServerEvent('deck_generated', 'generator', {
    count,
    category,
    mode,
    external_sync: source === 'alquran',
    excluded_count: excludeKeys.length,
  })

  return Response.json({
    totalSurahs: sourceList.length,
    totalModes: ALL_QUIZ_TYPES.length,
    totalCombinations: 12000,
    category,
    mode,
    questionKeys,
    questions,
  })
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams
  const rawExclude = sp.get('exclude')
  const excludeKeys = rawExclude
    ? sanitizeExcludeKeys(rawExclude.split(','))
    : []
  return handleGenerate(
    req,
    Number(sp.get('count') ?? 10),
    (sp.get('category') ?? 'all') as GeneratorCategory,
    (sp.get('mode') ?? 'mixed') as GeneratorMode,
    sp.get('source'),
    excludeKeys
  )
}

export async function POST(req: Request) {
  if (isBodyTooLarge(req, 32_000)) {
    return Response.json({ error: 'Request payload too large' }, { status: 413 })
  }
  const body = await req.json().catch(() => ({}))
  const excludeKeys = sanitizeExcludeKeys(body.excludeKeys)
  return handleGenerate(
    req,
    Number(body.count ?? 10),
    String(body.category ?? 'all') as GeneratorCategory,
    String(body.mode ?? 'mixed') as GeneratorMode,
    typeof body.source === 'string' ? body.source : null,
    excludeKeys
  )
}
