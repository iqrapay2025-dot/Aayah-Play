import { captureServerEvent } from '@/lib/analytics/posthog-server'
import { checkRateLimit } from '@/lib/game/ratelimit'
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

async function handleGenerate(
  req: Request,
  rawCount: number,
  rawCategory: GeneratorCategory,
  rawMode: GeneratorMode,
  source: string | null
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
  const questions = generateQuestions({ count, category, mode, sourceList })

  captureServerEvent('deck_generated', 'generator', {
    count,
    category,
    mode,
    external_sync: source === 'alquran',
  })

  return Response.json({
    totalSurahs: sourceList.length,
    totalModes: ALL_QUIZ_TYPES.length,
    totalCombinations: 12000,
    category,
    mode,
    questions,
  })
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams
  return handleGenerate(
    req,
    Number(sp.get('count') ?? 10),
    (sp.get('category') ?? 'all') as GeneratorCategory,
    (sp.get('mode') ?? 'mixed') as GeneratorMode,
    sp.get('source')
  )
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  return handleGenerate(
    req,
    Number(body.count ?? 10),
    String(body.category ?? 'all') as GeneratorCategory,
    String(body.mode ?? 'mixed') as GeneratorMode,
    typeof body.source === 'string' ? body.source : null
  )
}
