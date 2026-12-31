import { recordDeckGenerated } from '@/lib/analytics/admin-metrics'
import { captureServerEvent } from '@/lib/analytics/posthog-server'
import {
  CURRENT_AFFAIRS_YEAR,
  GeneralTopic,
  fetchLiveGeneralQuestions,
  generateGeneralQuestions,
} from '@/lib/game/general-questions'
import {
  HadithTopic,
  SahabahTopic,
  generateHadithQuestions,
  generateRamadanFiqhQuestions,
  generateSahabahQuestions,
} from '@/lib/game/islamic-studies'
import { fetchVerifiedLiveAyahs } from '@/lib/game/quran-api'
import { checkRateLimit, isBodyTooLarge } from '@/lib/game/ratelimit'
import { getStore } from '@/lib/game/store'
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
  'all-mixed',
  'islamic-studies',
  'ramadan-fiqh',
  'juz-amma',
  'animals',
  'nature',
  'prophets',
  'makki',
  'madani',
  'general-all',
  'general-math',
  'general-english',
  'general-affairs',
  'hadith-all',
  'hadith-character',
  'hadith-worship',
  'sahabah-all',
  'sahabah-caliphs',
  'sahabah-heroes',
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

const RECENT_SERVED_KEY = 'quran:recent_served_keys'
const RECENT_SERVED_TTL_SEC = 60 * 60 * 24 * 14 // 14 days
const MAX_SERVER_RECENT_KEYS = 2000
const MAX_COMBINED_EXCLUDE = 2500

function sanitizeExcludeKeys(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  return input
    .slice(-MAX_COMBINED_EXCLUDE)
    .map(item => String(item ?? '').trim().slice(0, 64))
    .filter(Boolean)
}

async function readServerRecentKeys(): Promise<string[]> {
  try {
    const raw = await getStore().get<string[]>(RECENT_SERVED_KEY)
    if (!Array.isArray(raw)) return []
    return raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
  } catch {
    return []
  }
}

async function recordServerRecentKeys(newKeys: string[]): Promise<void> {
  if (!Array.isArray(newKeys) || newKeys.length === 0) return
  try {
    const store = getStore()
    const existing = await readServerRecentKeys()
    const seen = new Set<string>()
    const merged: string[] = []
    for (const k of [...existing, ...newKeys]) {
      const trimmed = k.trim()
      if (!trimmed || seen.has(trimmed)) continue
      seen.add(trimmed)
      merged.push(trimmed)
    }
    await store.set(RECENT_SERVED_KEY, merged.slice(-MAX_SERVER_RECENT_KEYS), {
      ex: RECENT_SERVED_TTL_SEC,
    })
  } catch {
    // Non-blocking freshness tracking
  }
}

function mergeExcludeKeys(clientKeys: string[], serverKeys: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const k of [...clientKeys, ...serverKeys]) {
    if (!k || seen.has(k)) continue
    seen.add(k)
    out.push(k)
    if (out.length >= MAX_COMBINED_EXCLUDE) break
  }
  return out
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

  // Merge host browser history (priority) with server-wide 14-day rolling freshness pool
  const serverRecent = await readServerRecentKeys()
  const mergedExclude = mergeExcludeKeys(excludeKeys, serverRecent)

  if (mode === 'general') {
    const topic: GeneralTopic =
      category === 'general-math' ||
      category === 'general-english' ||
      category === 'general-affairs'
        ? category
        : 'general-all'
    const liveExtras =
      topic === 'general-all' || topic === 'general-affairs'
        ? await fetchLiveGeneralQuestions(Math.min(15, count))
        : []
    const questions = generateGeneralQuestions({
      count,
      topic,
      excludeKeys: mergedExclude,
      liveExtras,
    })
    const questionKeys = questions
      .map(q => q.key)
      .filter((k): k is string => typeof k === 'string' && k.length > 0)

    captureServerEvent('deck_generated', 'generator', {
      count,
      category: topic,
      mode,
      year: CURRENT_AFFAIRS_YEAR,
      excluded_count: mergedExclude.length,
    })
    void recordDeckGenerated({ mode, category: topic, count })
    void recordServerRecentKeys(questionKeys)

    return Response.json({
      totalSurahs: SURAHS.length,
      totalModes: ALL_QUIZ_TYPES.length,
      totalCombinations: 12000,
      category: topic,
      mode,
      year: CURRENT_AFFAIRS_YEAR,
      questionKeys,
      questions,
    })
  }

  if (mode === 'hadith') {
    const topic: HadithTopic =
      category === 'hadith-character' ||
      category === 'hadith-worship' ||
      category === 'ramadan-fiqh'
        ? category
        : 'hadith-all'
    const questions = generateHadithQuestions({ count, topic, excludeKeys: mergedExclude })
    const questionKeys = questions
      .map(q => q.key)
      .filter((k): k is string => typeof k === 'string' && k.length > 0)
    captureServerEvent('deck_generated', 'generator', {
      count,
      category: topic,
      mode,
      excluded_count: mergedExclude.length,
    })
    void recordDeckGenerated({ mode, category: topic, count })
    void recordServerRecentKeys(questionKeys)
    return Response.json({
      totalSurahs: SURAHS.length,
      totalModes: ALL_QUIZ_TYPES.length,
      totalCombinations: 12000,
      category: topic,
      mode,
      questionKeys,
      questions,
    })
  }

  if (mode === 'sahabah') {
    const topic: SahabahTopic =
      category === 'sahabah-caliphs' || category === 'sahabah-heroes'
        ? category
        : 'sahabah-all'
    const questions = generateSahabahQuestions({ count, topic, excludeKeys: mergedExclude })
    const questionKeys = questions
      .map(q => q.key)
      .filter((k): k is string => typeof k === 'string' && k.length > 0)
    captureServerEvent('deck_generated', 'generator', {
      count,
      category: topic,
      mode,
      excluded_count: mergedExclude.length,
    })
    void recordDeckGenerated({ mode, category: topic, count })
    void recordServerRecentKeys(questionKeys)
    return Response.json({
      totalSurahs: SURAHS.length,
      totalModes: ALL_QUIZ_TYPES.length,
      totalCombinations: 12000,
      category: topic,
      mode,
      questionKeys,
      questions,
    })
  }

  if (mode === 'mixed' && category === 'ramadan-fiqh') {
    const list = generateRamadanFiqhQuestions({ count, excludeKeys: mergedExclude })
    const questionKeys = list
      .map(q => q.key)
      .filter((k): k is string => typeof k === 'string' && k.length > 0)
    captureServerEvent('deck_generated', 'generator', {
      count,
      category,
      mode,
      excluded_count: mergedExclude.length,
    })
    void recordDeckGenerated({ mode, category, count })
    void recordServerRecentKeys(questionKeys)
    return Response.json({
      totalSurahs: SURAHS.length,
      totalModes: ALL_QUIZ_TYPES.length,
      totalCombinations: 12000,
      category,
      mode,
      questionKeys,
      questions: list,
    })
  }

  if (mode === 'mixed' && category === 'islamic-studies') {
    const half = Math.ceil(count / 2)
    const other = Math.max(0, count - half)
    const hList = generateHadithQuestions({ count: half, topic: 'hadith-all', excludeKeys: mergedExclude })
    const sList = generateSahabahQuestions({ count: other, topic: 'sahabah-all', excludeKeys: mergedExclude })
    const blended = []
    for (let i = 0; i < Math.max(hList.length, sList.length) && blended.length < count; i += 1) {
      if (hList[i] && blended.length < count) blended.push(hList[i])
      if (sList[i] && blended.length < count) blended.push(sList[i])
    }
    const questionKeys = blended
      .map(q => q.key)
      .filter((k): k is string => typeof k === 'string' && k.length > 0)
    captureServerEvent('deck_generated', 'generator', {
      count,
      category,
      mode,
      excluded_count: mergedExclude.length,
    })
    void recordDeckGenerated({ mode, category, count })
    void recordServerRecentKeys(questionKeys)
    return Response.json({
      totalSurahs: SURAHS.length,
      totalModes: ALL_QUIZ_TYPES.length,
      totalCombinations: 12000,
      category,
      mode,
      questionKeys,
      questions: blended,
    })
  }

  if (mode === 'mixed' && category === 'general-all') {
    const liveExtras = await fetchLiveGeneralQuestions(Math.min(15, count))
    const gList = generateGeneralQuestions({ count, topic: 'general-all', excludeKeys: mergedExclude, liveExtras })
    const questionKeys = gList
      .map(q => q.key)
      .filter((k): k is string => typeof k === 'string' && k.length > 0)
    captureServerEvent('deck_generated', 'generator', {
      count,
      category,
      mode,
      year: CURRENT_AFFAIRS_YEAR,
      excluded_count: mergedExclude.length,
    })
    void recordDeckGenerated({ mode, category, count })
    void recordServerRecentKeys(questionKeys)
    return Response.json({
      totalSurahs: SURAHS.length,
      totalModes: ALL_QUIZ_TYPES.length,
      totalCombinations: 12000,
      category,
      mode,
      questionKeys,
      questions: gList,
    })
  }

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
  let questions = generateQuestions({
    count,
    category,
    mode,
    sourceList,
    excludeKeys: mergedExclude,
    extraAyahs,
  })

  // When Mixed + All Topics Mixed is chosen, blend Quran (~55%) with Hadith (~15%), Sahabah (~15%) & General Quiz (~15%)
  if (mode === 'mixed' && category === 'all-mixed' && count >= 4) {
    const hadithCount = Math.max(1, Math.round(count * 0.15))
    const sahabahCount = Math.max(1, Math.round(count * 0.15))
    const generalCount = Math.max(1, Math.round(count * 0.15))
    const quranCount = Math.max(1, count - hadithCount - sahabahCount - generalCount)

    const liveGeneral = await fetchLiveGeneralQuestions(Math.min(10, generalCount + 2)).catch(() => [])
    const quranPart = questions.slice(0, quranCount)
    const hadithPart = generateHadithQuestions({ count: hadithCount, topic: 'hadith-all', excludeKeys: mergedExclude })
    const sahabahPart = generateSahabahQuestions({ count: sahabahCount, topic: 'sahabah-all', excludeKeys: mergedExclude })
    const generalPart = generateGeneralQuestions({
      count: generalCount,
      topic: 'general-all',
      excludeKeys: mergedExclude,
      liveExtras: liveGeneral,
    })

    const blended = []
    const seenKeys = new Set<string>()
    const buckets = [quranPart, hadithPart, sahabahPart, generalPart]
    const maxLen = Math.max(...buckets.map(b => b.length))
    for (let i = 0; i < maxLen && blended.length < count; i += 1) {
      for (const b of buckets) {
        const item = b[i]
        if (!item) continue
        const k = item.key ?? `${item.type}:${item.prompt}`
        if (!seenKeys.has(k) && blended.length < count) {
          seenKeys.add(k)
          blended.push(item)
        }
      }
    }
    if (blended.length < count) {
      for (const item of questions) {
        const k = item.key ?? `${item.type}:${item.prompt}`
        if (!seenKeys.has(k) && blended.length < count) {
          seenKeys.add(k)
          blended.push(item)
        }
      }
    }
    questions = blended
  }
  const questionKeys = questions
    .map(q => q.key)
    .filter((k): k is string => typeof k === 'string' && k.length > 0)

  captureServerEvent('deck_generated', 'generator', {
    count,
    category,
    mode,
    external_sync: source === 'alquran',
    excluded_count: mergedExclude.length,
  })
  void recordDeckGenerated({ mode, category, count })
  void recordServerRecentKeys(questionKeys)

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
  if (isBodyTooLarge(req, 80_000)) {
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
