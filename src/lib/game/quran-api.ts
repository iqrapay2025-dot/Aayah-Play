import { AyahEntry } from '@/lib/game/ayah-bank'
import { getStore } from '@/lib/game/store'
import { SurahMeta } from '@/lib/game/surahs'

const CACHE_TTL_SECONDS = 60 * 60 * 24 // 24 hours
const FETCH_TIMEOUT_MS = 3500

const FALLBACK_WORDS = [
  'mercy',
  'light',
  'truth',
  'patience',
  'wisdom',
  'guidance',
  'justice',
  'peace',
  'prayer',
  'heart',
  'heaven',
  'earth',
]

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function buildBlankFromTranslation(text: string): {
  blankPrompt: string
  blankAnswer: string
  blankDistractors: string[]
} | null {
  const words = text.split(/\s+/)
  const candidates = words
    .map((w, idx) => ({ raw: w, clean: w.replace(/[^a-zA-Z]/g, ''), idx }))
    .filter(
      item =>
        item.clean.length >= 5 &&
        item.clean.length <= 14 &&
        !['indeed', 'which', 'their', 'those', 'there', 'would', 'shall', 'about', 'under', 'after', 'before'].includes(
          item.clean.toLowerCase()
        )
    )
  if (candidates.length === 0) return null
  const chosen = candidates[Math.floor(Math.random() * candidates.length)]
  const blankPrompt = words
    .map((w, idx) => (idx === chosen.idx ? w.replace(chosen.clean, '______') : w))
    .join(' ')
  const lowerAns = chosen.clean.toLowerCase()
  const distractors = shuffle(FALLBACK_WORDS.filter(w => w !== lowerAns)).slice(0, 3)
  return {
    blankPrompt,
    blankAnswer: chosen.clean,
    blankDistractors: distractors,
  }
}

type AlQuranEditionResponse = {
  data?: Array<{
    ayahs?: Array<{
      numberInSurah: number
      text: string
    }>
  }>
}

async function loadSurahAyahs(surah: SurahMeta): Promise<AyahEntry[]> {
  const store = getStore()
  const cacheKey = `quran:surah:${surah.number}`
  const cached = await store.get<AyahEntry[]>(cacheKey)
  if (Array.isArray(cached) && cached.length > 0) return cached

  try {
    const res = await fetch(
      `https://api.alquran.cloud/v1/surah/${surah.number}/editions/quran-uthmani,en.sahih`,
      { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }
    )
    if (!res.ok) return []
    const json = (await res.json()) as AlQuranEditionResponse
    const arAyahs = json.data?.[0]?.ayahs ?? []
    const enAyahs = json.data?.[1]?.ayahs ?? []
    if (arAyahs.length === 0 || enAyahs.length === 0) return []

    const pairs = arAyahs
      .map((ar, i) => ({
        numberInSurah: ar.numberInSurah,
        arabic: String(ar.text ?? '').trim(),
        translation: String(enAyahs[i]?.text ?? '').trim(),
      }))
      .filter(
        p =>
          p.arabic.length > 4 &&
          p.arabic.length <= 220 &&
          p.translation.length > 10 &&
          p.translation.length <= 220
      )

    if (pairs.length === 0) return []

    const allTranslations = pairs.map(p => p.translation)
    const entries: AyahEntry[] = []
    for (let i = 0; i < pairs.length; i += 1) {
      const cur = pairs[i]
      const blank = buildBlankFromTranslation(cur.translation)
      if (!blank) continue
      const next = pairs[i + 1]
      const nextDistractors = next
        ? shuffle(
            allTranslations.filter(t => t !== cur.translation && t !== next.translation)
          ).slice(0, 3)
        : undefined
      entries.push({
        surahNumber: surah.number,
        surahName: surah.name,
        ayahNumber: cur.numberInSurah,
        arabic: cur.arabic,
        translation: cur.translation,
        hint: `Surah #${surah.number} · ${surah.revelation} · Juz ${surah.juz}`,
        blankPrompt: blank.blankPrompt,
        blankAnswer: blank.blankAnswer,
        blankDistractors: blank.blankDistractors,
        ...(next && nextDistractors && nextDistractors.length === 3
          ? {
              nextArabic: next.arabic,
              nextTranslation: next.translation,
              nextDistractors,
            }
          : {}),
      })
    }

    // Keep cached payload compact (up to 25 versatile ayahs per Surah)
    const trimmed = shuffle(entries).slice(0, 25)
    if (trimmed.length > 0) {
      await store.set(cacheKey, trimmed, { ex: CACHE_TTL_SECONDS })
    }
    return trimmed
  } catch {
    return []
  }
}

export async function fetchVerifiedLiveAyahs(
  poolSurahs: SurahMeta[],
  desiredCount: number
): Promise<AyahEntry[]> {
  if (poolSurahs.length === 0) return []
  const sampleSize = Math.min(3, Math.max(1, Math.ceil(desiredCount / 6)), poolSurahs.length)
  const picked = shuffle(poolSurahs).slice(0, sampleSize)
  const batches = await Promise.all(picked.map(s => loadSurahAyahs(s)))
  return shuffle(batches.flat())
}
