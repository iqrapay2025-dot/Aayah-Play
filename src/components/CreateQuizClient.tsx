'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArabicAwareText } from '@/components/ArabicAwareText'
import { FlatCheckIcon, FlatClueIcon } from '@/components/FlatIcons'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { trackEvent } from '@/lib/analytics/client'
import { readRecentQuestionKeys, recordRecentQuestionKeys } from '@/lib/game/history'
import { writeSession } from '@/lib/game/session'
import { GeneratorCategory, GeneratorMode } from '@/lib/game/surahs'

type RoomSettings = {
  seconds: 10 | 15 | 20 | 30
  speedScoring: boolean
  showLeaderboard: boolean
  teamMode: boolean
  teamCount: number
  maxPlayers: number
  allowLateJoin: boolean
}

const MODE_TILES: {
  mode: GeneratorMode
  icon: string
  label: string
  hint: string
  accent: string
  tint: string
}[] = [
  { mode: 'mixed', icon: 'star', label: 'Mixed', hint: 'All 14 formats', accent: '#196CFF', tint: '#EEF4FF' },
  { mode: 'multi-icon', icon: 'elephant', label: 'Multi-Icon', hint: 'Combine 2–4 clues', accent: '#196CFF', tint: '#EEF4FF' },
  { mode: 'ayah-clue', icon: 'book', label: 'Ayah & Meaning', hint: 'Arabic + translation', accent: '#0F9D7A', tint: '#D1FAE5' },
  { mode: 'audio-guess', icon: 'headphones', label: 'Audio Guess', hint: 'Listen & pick Surah', accent: '#4F46E5', tint: '#EEF2FF' },
  { mode: 'fill-blank', icon: 'pen', label: 'Fill Blank', hint: 'Complete the Ayah', accent: '#FF5A5F', tint: '#FFE4DE' },
  { mode: 'next-ayah', icon: 'arrow', label: 'Next Ayah', hint: 'Pick following verse', accent: '#F5A623', tint: '#FEF3C7' },
  { mode: 'makki-madani', icon: 'mosque', label: 'Makki / Madani', hint: '2-button speed blitz', accent: '#196CFF', tint: '#EEF4FF' },
  { mode: 'prophet-story', icon: 'scroll', label: 'Prophet Story', hint: 'Guess from narrative', accent: '#0F9D7A', tint: '#D1FAE5' },
  { mode: 'order-number', icon: 'compass', label: 'Surah Order', hint: 'Mushaf number sequence', accent: '#101828', tint: '#F4F1EA' },
  { mode: 'odd-one-out', icon: 'scale', label: 'Odd One Out', hint: 'Spot the outlier', accent: '#FF5A5F', tint: '#FFE4DE' },
  { mode: 'verse-count', icon: 'hourglass', label: 'Count & Meaning', hint: 'Verses & English name', accent: '#F5A623', tint: '#FEF3C7' },
  { mode: 'type-answer', icon: 'pen', label: 'Type Answer', hint: 'Name, meaning or #', accent: '#4F46E5', tint: '#EEF2FF' },
  { mode: 'hadith', icon: 'scroll', label: 'Hadith & Evidence', hint: 'Bukhari & Muslim', accent: '#0F9D7A', tint: '#D1FAE5' },
  { mode: 'sahabah', icon: 'shield', label: 'Sahabah Studies', hint: 'Companions (RA)', accent: '#196CFF', tint: '#EEF4FF' },
  { mode: 'general', icon: 'compass', label: 'General Quiz', hint: 'Math, English & 2026', accent: '#F5A623', tint: '#FEF3C7' },
]

type PreviewSample = {
  icon?: string
  clues?: string[]
  prompt: string
  arabic?: string
  translation?: string
  audioUrl?: string
  hint?: string
  options: string[]
  answer: number
}

const OPTION_META = [
  { letter: 'A', badge: 'bg-[#3B66F5] text-white', hex: '#3B66F5' },
  { letter: 'B', badge: 'bg-[#E85D75] text-white', hex: '#E85D75' },
  { letter: 'C', badge: 'bg-[#00A88F] text-white', hex: '#00A88F' },
  { letter: 'D', badge: 'bg-[#F4A62A] text-[#101828]', hex: '#F4A62A' },
]

const MODE_SAMPLES: Record<GeneratorMode, PreviewSample> = {
  mixed: {
    clues: ['elephant', 'bird', 'mountain'],
    prompt: 'Combine the clues — which Surah is this?',
    hint: 'Army approaching Makkah',
    options: ['Al-Fil', 'An-Naml', 'Al-Kahf', 'An-Nahl'],
    answer: 0,
  },
  'multi-icon': {
    clues: ['elephant', 'bird', 'mountain'],
    prompt: 'Combine the clues — which Surah is this?',
    hint: 'Army approaching Makkah',
    options: ['Al-Fil', 'An-Naml', 'Al-Kahf', 'An-Nahl'],
    answer: 0,
  },
  'ayah-clue': {
    icon: 'book',
    prompt: 'Which Surah is this Ayah from?',
    arabic: 'اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ',
    translation: 'Allah is the Light of the heavens and the earth.',
    hint: 'From the famous Verse of Light',
    options: ['An-Nur', 'Al-Baqarah', 'Al-Mulk', 'Ya-Sin'],
    answer: 0,
  },
  'audio-guess': {
    icon: 'headphones',
    prompt: 'Listen to the recitation — which Surah is it?',
    audioUrl: 'https://cdn.islamic.network/quran/audio/64/ar.alafasy/1.mp3',
    hint: 'Opening verse of the Quran',
    options: ['Al-Fatihah', 'Al-Ikhlas', 'Al-Falaq', 'An-Nas'],
    answer: 0,
  },
  'fill-blank': {
    icon: 'pen',
    prompt: 'Fill in the missing word from this Ayah:',
    translation: 'For indeed, with ______ will be ease.',
    hint: 'From Surah Ash-Sharh (94:5)',
    options: ['hardship', 'patience', 'effort', 'time'],
    answer: 0,
  },
  'next-ayah': {
    icon: 'arrow',
    prompt: 'Which Ayah comes immediately next?',
    arabic: 'وَالضُّحَىٰ',
    translation: '"By the morning brightness."',
    hint: 'Surah Ad-Duha (93:1)',
    options: [
      'And by the night when it covers with darkness.',
      'Your Lord has not taken leave of you.',
      'And the Hereafter is better for you.',
      'Did He not find you an orphan?',
    ],
    answer: 0,
  },
  'makki-madani': {
    icon: 'mosque',
    prompt: 'Was Surah Al-Baqarah revealed as Makki or Madani?',
    hint: 'Surah #2 · 286 verses · "The Cow"',
    options: ['Makki', 'Madani'],
    answer: 1,
  },
  'prophet-story': {
    icon: 'scroll',
    prompt: 'Which Surah tells the story of Prophet Yusuf and his dream of eleven stars?',
    hint: 'Prophet narrative clue',
    options: ['Yusuf', 'Yunus', 'Ibrahim', 'Nuh'],
    answer: 0,
  },
  'order-number': {
    icon: '#104 → ?',
    prompt: 'Which Surah comes immediately after Al-Humazah (#104)?',
    hint: 'Look at Juz 30',
    options: ['Al-Fil', 'Quraysh', 'Al-Asr', 'Al-Maun'],
    answer: 0,
  },
  'odd-one-out': {
    icon: 'scale',
    prompt: 'Odd One Out: Which Surah is revealed differently from the other three?',
    hint: 'Think Makki vs. Madani',
    options: ['Al-Ikhlas', 'Al-Falaq', 'An-Nasr', 'Al-Fil'],
    answer: 2,
  },
  'verse-count': {
    icon: 'hourglass',
    prompt: 'How many verses (ayahs) are in Surah Al-Mulk?',
    hint: 'Surah #67 · "The Sovereignty"',
    options: ['30 verses', '25 verses', '35 verses', '42 verses'],
    answer: 0,
  },
  'type-answer': {
    clues: ['spider', 'mountain'],
    prompt: 'Type the Surah name, English meaning, or number:',
    hint: 'Spelling-flexible · autocomplete hints while typing',
    options: ['Al-Ankabut'],
    answer: 0,
  },
  hadith: {
    icon: 'scroll',
    prompt: 'According to the famous opening Hadith, "Actions are judged by ___."',
    hint: 'Evidence: Sahih al-Bukhari #1 & Sahih Muslim #1907',
    options: ['Intentions', 'Wealth', 'Strength', 'Status'],
    answer: 0,
  },
  sahabah: {
    icon: 'shield',
    prompt: 'Which Companion earned the title "As-Siddiq" (The Truthful) and became the first Caliph?',
    hint: 'Closest companion during the Hijrah',
    options: ['Abu Bakr (RA)', 'Umar ibn al-Khattab (RA)', 'Bilal ibn Rabah (RA)', 'Zayd ibn Thabit (RA)'],
    answer: 0,
  },
  general: {
    icon: 'compass',
    prompt: 'Which three countries are co-hosting the 2026 FIFA World Cup?',
    hint: 'Mixes Simple Math, English & 2026 Current Affairs',
    options: [
      'USA, Canada & Mexico',
      'Spain, Portugal & Morocco',
      'Germany, France & Italy',
      'Brazil, Argentina & Chile',
    ],
    answer: 0,
  },
}

const CATEGORIES: { value: GeneratorCategory; label: string; desc: string }[] = [
  { value: 'all', label: 'All 114 Surahs', desc: 'Complete Mushaf' },
  { value: 'juz-amma', label: 'Juz Amma (Juz 30)', desc: 'Short Surahs' },
  { value: 'animals', label: 'Animals & Creatures', desc: 'Themed rounds' },
  { value: 'nature', label: 'Nature & Cosmos', desc: 'Sun, moon & earth' },
  { value: 'prophets', label: 'Prophets', desc: 'Stories & lives' },
  { value: 'makki', label: 'Makki Surahs', desc: 'Revealed in Makkah' },
  { value: 'madani', label: 'Madani Surahs', desc: 'Revealed in Madinah' },
]

const HADITH_CATEGORIES: { value: GeneratorCategory; label: string; desc: string }[] = [
  { value: 'hadith-all', label: 'All Sahih Hadith', desc: 'Bukhari & Muslim' },
  { value: 'hadith-character', label: 'Character & Manners', desc: 'Adab, family & speech' },
  { value: 'hadith-worship', label: 'Faith & Worship', desc: 'Pillars, prayer & hearts' },
]

const SAHABAH_CATEGORIES: { value: GeneratorCategory; label: string; desc: string }[] = [
  { value: 'sahabah-all', label: 'All Companions', desc: 'Men & women of Seerah' },
  { value: 'sahabah-caliphs', label: 'Rightly Guided Caliphs', desc: 'Abu Bakr to Ali (RA)' },
  { value: 'sahabah-heroes', label: 'Scholars & Pioneers', desc: 'First believers & heroes' },
]

const GENERAL_CATEGORIES: { value: GeneratorCategory; label: string; desc: string }[] = [
  { value: 'general-all', label: 'All General Topics', desc: 'Math, English & 2026' },
  { value: 'general-math', label: 'Simple Math', desc: 'Mental arithmetic & %' },
  { value: 'general-english', label: 'English', desc: 'Grammar, vocab & idioms' },
  { value: 'general-affairs', label: 'Current Affairs (2026)', desc: 'Yearly world events' },
]

const MIXED_CATEGORIES: { value: GeneratorCategory; label: string; desc: string }[] = [
  { value: 'all-mixed', label: 'All Topics Mixed', desc: 'Quran, Hadith, Sahabah & General' },
  { value: 'all', label: 'Quran Only (All 114)', desc: 'Pure Quran modes' },
  { value: 'juz-amma', label: 'Juz Amma (Juz 30)', desc: 'Short Surahs' },
  { value: 'islamic-studies', label: 'Hadith & Sahabah', desc: 'Bukhari, Muslim & Companions' },
  { value: 'general-all', label: 'Math, English & 2026', desc: 'General Knowledge mix' },
  { value: 'animals', label: 'Animals & Creatures', desc: 'Themed Surahs' },
  { value: 'nature', label: 'Nature & Cosmos', desc: 'Sun, moon & earth' },
  { value: 'prophets', label: 'Prophets', desc: 'Stories & lives' },
  { value: 'makki', label: 'Makki Surahs', desc: 'Revealed in Makkah' },
  { value: 'madani', label: 'Madani Surahs', desc: 'Revealed in Madinah' },
]

export function CreateQuizClient() {
  const router = useRouter()

  const [mode, setMode] = useState<GeneratorMode>('mixed')
  const [category, setCategory] = useState<GeneratorCategory>('all-mixed')
  const [count, setCount] = useState<number>(10)
  const [countDraft, setCountDraft] = useState<string>('10')
  const [teamDraft, setTeamDraft] = useState<string>('2')
  const [settings, setSettings] = useState<RoomSettings>({
    seconds: 20,
    speedScoring: true,
    showLeaderboard: true,
    teamMode: false,
    teamCount: 2,
    maxPlayers: 200,
    allowLateJoin: true,
  })
  const [launching, setLaunching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const categoryList =
    mode === 'mixed'
      ? MIXED_CATEGORIES
      : mode === 'general'
        ? GENERAL_CATEGORIES
        : mode === 'hadith'
          ? HADITH_CATEGORIES
          : mode === 'sahabah'
            ? SAHABAH_CATEGORIES
            : CATEGORIES
  const activeMode = MODE_TILES.find(t => t.mode === mode) ?? MODE_TILES[0]
  const activeCategory = categoryList.find(c => c.value === category) ?? categoryList[0]
  const activeSample = MODE_SAMPLES[mode]

  const selectMode = (nextMode: GeneratorMode) => {
    setMode(nextMode)
    if (nextMode === 'mixed') {
      if (!MIXED_CATEGORIES.some(c => c.value === category)) setCategory('all-mixed')
    } else if (nextMode === 'general') {
      if (!category.startsWith('general-')) setCategory('general-all')
    } else if (nextMode === 'hadith') {
      if (!category.startsWith('hadith-')) setCategory('hadith-all')
    } else if (nextMode === 'sahabah') {
      if (!category.startsWith('sahabah-')) setCategory('sahabah-all')
    } else if (
      category === 'all-mixed' ||
      category === 'islamic-studies' ||
      category.startsWith('general-') ||
      category.startsWith('hadith-') ||
      category.startsWith('sahabah-')
    ) {
      setCategory('all')
    }
  }

  const startGame = async () => {
    if (launching) return
    setLaunching(true)
    setError(null)
    try {
      const genRes = await fetch('/api/questions/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          count,
          category,
          mode,
          excludeKeys: readRecentQuestionKeys(),
        }),
      })
      const genData = await genRes.json().catch(() => ({}))
      if (!genRes.ok || !Array.isArray(genData.questions) || genData.questions.length === 0) {
        setError(genData.error ?? 'Could not prepare questions. Please try again.')
        return
      }

      const roomRes = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          title: `${activeMode.label} · ${activeCategory.label}`,
          questions: genData.questions,
          settings,
        }),
      })
      const room = await roomRes.json().catch(() => ({}))
      if (!roomRes.ok || !room.code || !room.host) {
        setError(room.error ?? 'Could not launch the room. Please try again.')
        return
      }

      if (Array.isArray(genData.questionKeys)) {
        recordRecentQuestionKeys(genData.questionKeys)
      }

      trackEvent('host_game_launched', {
        mode,
        category,
        count,
        seconds: settings.seconds,
        teamMode: settings.teamMode,
        teamCount: settings.teamCount,
      })

      writeSession(room.code, { host: room.host })
      router.push(`/play/${room.code}`)
    } catch {
      setError('Network error while starting the room. Please try again.')
    } finally {
      setLaunching(false)
    }
  }

  return (
    <div className="calligraphy-bg flex min-h-screen flex-col bg-[#FAF9F6] text-[#101828]">
      <Navbar />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link
              href="/"
              className="mb-3 inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] bg-white px-2.5 py-1 text-xs font-bold text-[#475467] transition-colors hover:border-[#196CFF] hover:text-[#196CFF]"
            >
              ← Back to Home
            </Link>
            <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-4xl">
              Host a Live Quiz
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#475467] sm:text-base">
              Pick a quiz mode, topic, and game rules — we generate verified, non-repeating questions across Qur&apos;an, Sahih Hadith, Sahabah Studies &amp; General Knowledge.
            </p>
          </div>
          <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#D1FAE5] px-3.5 py-1.5 text-xs font-bold text-[#065F46]">
            <FlatCheckIcon className="h-3.5 w-3.5" />
            14 Verified Quiz Formats
          </span>
        </div>

        {/* Inline Error Banner */}
        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FFF1F1] px-4 py-3 text-xs font-semibold text-[#B42318] sm:text-sm"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="font-bold opacity-70 hover:opacity-100"
            >
              ×
            </button>
          </div>
        )}

        {/* Step 1 — Quiz Mode */}
        <section aria-labelledby="step-mode-heading" className="space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold tracking-[0.14em] text-[#196CFF] uppercase">
                Step 1
              </p>
              <h2
                id="step-mode-heading"
                className="text-lg font-extrabold tracking-[-0.02em] text-[#101828] sm:text-xl"
              >
                Choose Quiz Mode
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#667085]">
              Selected: <strong className="text-[#101828]">{activeMode.label}</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {MODE_TILES.map(tile => {
              const selected = mode === tile.mode
              return (
                <button
                  key={tile.mode}
                  type="button"
                  onClick={() => selectMode(tile.mode)}
                  aria-pressed={selected}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl border-2 p-3 text-center transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] ${
                    selected
                      ? 'border-[#196CFF] bg-[#EEF4FF] shadow-[0_12px_28px_-18px_rgba(25,108,255,0.45)]'
                      : 'border-[#E4E7EC] bg-white hover:-translate-y-0.5 hover:border-[#93C5FD] hover:bg-[#FAF9F6]'
                  }`}
                >
                  {selected && (
                    <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#196CFF] text-white">
                      <FlatCheckIcon className="h-3 w-3" />
                    </span>
                  )}
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{ backgroundColor: tile.tint, color: tile.accent }}
                  >
                    <FlatClueIcon clue={tile.icon} className="h-6 w-6" />
                  </span>
                  <span className="mt-2.5 text-xs font-extrabold leading-tight text-[#101828]">
                    {tile.label}
                  </span>
                  <span className="mt-0.5 text-[10px] leading-tight text-[#667085]">
                    {tile.hint}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Open Mentimeter Live Quiz Preview Card */}
          <div
            key={mode}
            className="stage-enter overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_24px_60px_-36px_rgba(16,24,40,0.22)]"
          >
            {/* Whisper-Quiet Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-5 py-3 sm:px-7">
              <span className="flex items-center gap-2 text-xs font-bold text-[#101828]">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-md"
                  style={{ backgroundColor: activeMode.tint, color: activeMode.accent }}
                >
                  <FlatClueIcon clue={activeMode.icon} className="h-3.5 w-3.5" />
                </span>
                Sample Preview · {activeMode.label}
              </span>
              <span className="rounded-full bg-[#F4F1EA] px-3 py-0.5 text-[10px] font-bold tracking-wide text-[#475467] uppercase">
                How players see this round
              </span>
            </div>

            {/* Preview Body — Matches Live Mentimeter Room */}
            <div className="mx-auto max-w-4xl p-5 sm:p-8">
              {/* Left-aligned editorial prompt + compact circular SVG clock */}
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold tracking-[0.14em] text-[#667085] uppercase">
                    Question 3 of 10 · {activeMode.label}
                  </p>
                  <h3 className="mt-1.5 text-lg font-extrabold tracking-[-0.03em] text-[#101828] sm:text-2xl">
                    {activeSample.prompt}
                  </h3>
                </div>
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center sm:h-16 sm:w-16" aria-hidden="true">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 64 64">
                    <circle cx="32" cy="32" r="27" fill="#F4F1EA" stroke="#E5E7EB" strokeWidth="4.5" />
                    <circle
                      cx="32"
                      cy="32"
                      r="27"
                      fill="none"
                      stroke="#3B66F5"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeDasharray="169.6"
                      strokeDashoffset="34"
                    />
                  </svg>
                  <span className="absolute text-base font-extrabold text-[#101828] tabular-nums sm:text-lg">
                    18
                  </span>
                </div>
              </div>

              {/* Open-canvas visual / Arabic clue */}
              <div className="my-6 flex flex-col items-center justify-center text-center">
                {activeSample.clues && activeSample.clues.length > 1 ? (
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {activeSample.clues.map((ic, idx) => (
                      <span key={`${ic}-${idx}`} className="flex items-center gap-3">
                        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FAF9F6] text-[#3B66F5] sm:h-16 sm:w-16">
                          <FlatClueIcon clue={ic} className="h-7 w-7 sm:h-8 sm:w-8" />
                        </span>
                        {idx < activeSample.clues!.length - 1 && (
                          <span className="text-lg font-extrabold text-[#3B66F5]">+</span>
                        )}
                      </span>
                    ))}
                  </div>
                ) : activeSample.icon && !activeSample.arabic && !activeSample.translation && !activeSample.audioUrl ? (
                  <span className="flex min-h-16 min-w-16 items-center justify-center rounded-2xl bg-[#FAF9F6] px-4 text-[#3B66F5]">
                    <FlatClueIcon clue={activeSample.icon} className="h-8 w-8" />
                  </span>
                ) : null}

                {/* Open Arabic Ayah (Scheherazade New, RTL — no boxed border) */}
                {activeSample.arabic && (
                  <p
                    dir="rtl"
                    className="font-arabic mx-auto my-1 max-w-2xl text-3xl leading-[1.8] text-[#101828] sm:text-4xl"
                  >
                    {activeSample.arabic}
                  </p>
                )}

                {/* English Translation / Blank */}
                {activeSample.translation && (
                  <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed font-medium text-[#475467] sm:text-base">
                    {activeSample.translation}
                  </p>
                )}

                {/* Playable Audio Recitation Preview */}
                {activeSample.audioUrl && (
                  <div className="mx-auto mt-3 w-full max-w-sm rounded-xl border border-[#BFDBFE] bg-[#EEF4FF] p-2.5">
                    <audio
                      controls
                      preload="none"
                      src={activeSample.audioUrl}
                      className="h-9 w-full"
                    />
                  </div>
                )}

                {/* Warm Marigold Hint Pill */}
                {activeSample.hint && (
                  <span className="mt-3 inline-flex rounded-full bg-[#FEF3C7] px-3.5 py-1 text-xs font-bold text-[#92400E]">
                    Hint: <ArabicAwareText text={activeSample.hint} />
                  </span>
                )}
              </div>

              {/* Answer Options */}
              {mode === 'type-answer' ? (
                <div className="mx-auto mt-4 max-w-md space-y-2.5">
                  <div className="flex items-center gap-2 rounded-xl border-2 border-[#3B66F5] bg-[#EEF4FF]/60 px-4 py-3">
                    <span className="flex-1 text-left text-sm font-bold text-[#101828]">
                      Al-Ankabut
                    </span>
                    <span className="rounded-lg bg-[#3B66F5] px-3 py-1 text-xs font-extrabold text-white">
                      Lock Answer
                    </span>
                  </div>
                  <p className="text-center text-[11px] font-semibold text-[#667085]">
                    Spelling-flexible — accepts name (Al-Ankabut / Ankabut), meaning (The Spider), or number (29) with live suggestions.
                  </p>
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {activeSample.options.map((opt, idx) => {
                    const meta = OPTION_META[idx] ?? OPTION_META[0]
                    const isCorrect = activeSample.answer === idx
                    return (
                      <div
                        key={`${meta.letter}-${opt}`}
                        className={`flex items-center justify-between gap-2.5 rounded-xl px-4 py-3.5 text-left ${
                          isCorrect
                            ? 'bg-[#D1FAE5]/60 ring-2 ring-[#00A88F]'
                            : 'bg-[#FAF9F6]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full"
                            style={{ backgroundColor: isCorrect ? '#00A88F' : meta.hex }}
                          />
                          <span className="text-xs font-bold leading-snug text-[#101828] sm:text-sm">
                            <ArabicAwareText text={opt} />
                          </span>
                        </div>
                        {isCorrect && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#00A88F] px-2.5 py-0.5 text-[10px] font-bold text-white">
                            <FlatCheckIcon className="h-3 w-3" />
                            Sample Answer
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Mixed Mode Rotation Note */}
            {mode === 'mixed' && (
              <div className="border-t border-[#E4E7EC] bg-[#FAF9F6] px-4 py-3 sm:px-6">
                <p className="mb-2 text-center text-[11px] font-bold text-[#475467]">
                  Rotates across all 14 verified formats (Quran, Hadith, Sahabah & General Quiz) — zero repeats in a match
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {MODE_TILES.filter(t => t.mode !== 'mixed').map(tile => (
                    <span
                      key={tile.mode}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-2.5 py-1 text-[10px] font-bold text-[#344054]"
                    >
                      <span style={{ color: tile.accent }}>
                        <FlatClueIcon clue={tile.icon} className="h-3 w-3" />
                      </span>
                      {tile.label}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Step 2 — Topic / Scope */}
        <section aria-labelledby="step-topic-heading" className="space-y-4">
          <div>
            <p className="text-[11px] font-extrabold tracking-[0.14em] text-[#0F9D7A] uppercase">
              Step 2
            </p>
            <h2
              id="step-topic-heading"
              className="text-lg font-extrabold tracking-[-0.02em] text-[#101828] sm:text-xl"
            >
              Pick Topic or Scope
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {categoryList.map(cat => {
              const selected = category === cat.value
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  aria-pressed={selected}
                  className={`flex items-center justify-between gap-2 rounded-xl border-2 px-4 py-3.5 text-left transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] ${
                    selected
                      ? 'border-[#0F9D7A] bg-[#D1FAE5]/60 text-[#101828]'
                      : 'border-[#E4E7EC] bg-white text-[#101828] hover:border-[#6EE7B7] hover:bg-[#FAF9F6]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold">{cat.label}</p>
                    <p className="truncate text-[11px] font-medium text-[#667085]">
                      {cat.desc}
                    </p>
                  </div>
                  {selected && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0F9D7A] text-white">
                      <FlatCheckIcon className="h-3 w-3" />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {/* Step 3 — Game Rules */}
        <section aria-labelledby="step-rules-heading" className="space-y-4">
          <div>
            <p className="text-[11px] font-extrabold tracking-[0.14em] text-[#F5A623] uppercase">
              Step 3
            </p>
            <h2
              id="step-rules-heading"
              className="text-lg font-extrabold tracking-[-0.02em] text-[#101828] sm:text-xl"
            >
              Game Rules
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 md:grid-cols-2">
            {/* Questions Count */}
            <div>
              <span className="mb-2 block text-[11px] font-bold tracking-wider text-[#475467] uppercase">
                Number of Questions
              </span>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {([5, 10, 15, 20] as const).map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setCount(n)
                      setCountDraft(String(n))
                    }}
                    aria-pressed={count === n}
                    className={`rounded-xl border-2 py-3 text-sm font-extrabold tabular-nums transition-colors ${
                      count === n
                        ? 'border-[#101828] bg-[#101828] text-white'
                        : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#98A2B3]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Custom number of questions"
                  title="Custom number of questions (1–50)"
                  value={countDraft}
                  onChange={e => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 2)
                    setCountDraft(digits)
                    if (digits) {
                      const n = parseInt(digits, 10)
                      if (n >= 1 && n <= 50) setCount(n)
                    }
                  }}
                  onBlur={() => {
                    const n = parseInt(countDraft, 10)
                    const clamped = Number.isFinite(n) && n >= 1 ? Math.min(50, n) : count
                    setCount(clamped)
                    setCountDraft(String(clamped))
                  }}
                  placeholder="1–50"
                  className="w-full rounded-xl border-2 border-[#D0D5DD] bg-white px-2 py-3 text-center text-sm font-extrabold text-[#101828] tabular-nums focus:border-[#196CFF] focus:outline-none"
                />
              </div>
              <p className="mt-1 text-[10px] font-medium text-[#667085]">
                Pick a preset or enter any custom number from 1 to 50.
              </p>
            </div>

            {/* Timer */}
            <div>
              <span className="mb-2 block text-[11px] font-bold tracking-wider text-[#475467] uppercase">
                Timer per Question
              </span>
              <div className="grid grid-cols-4 gap-2">
                {([10, 15, 20, 30] as const).map(sec => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setSettings(prev => ({ ...prev, seconds: sec }))}
                    aria-pressed={settings.seconds === sec}
                    className={`rounded-xl border-2 py-3 text-sm font-extrabold tabular-nums transition-colors ${
                      settings.seconds === sec
                        ? 'border-[#196CFF] bg-[#196CFF] text-white'
                        : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#93C5FD]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            {/* Scoring */}
            <div>
              <span className="mb-2 block text-[11px] font-bold tracking-wider text-[#475467] uppercase">
                Scoring
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, speedScoring: true }))}
                  aria-pressed={settings.speedScoring}
                  className={`rounded-xl border-2 py-3 text-xs font-extrabold transition-colors sm:text-sm ${
                    settings.speedScoring
                      ? 'border-[#0F9D7A] bg-[#0F9D7A] text-white'
                      : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#6EE7B7]'
                  }`}
                >
                  Speed (500–1,000)
                </button>
                <button
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, speedScoring: false }))}
                  aria-pressed={!settings.speedScoring}
                  className={`rounded-xl border-2 py-3 text-xs font-extrabold transition-colors sm:text-sm ${
                    !settings.speedScoring
                      ? 'border-[#0F9D7A] bg-[#0F9D7A] text-white'
                      : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#6EE7B7]'
                  }`}
                >
                  Fixed 1,000
                </button>
              </div>
            </div>

            {/* Leaderboard */}
            <div>
              <span className="mb-2 block text-[11px] font-bold tracking-wider text-[#475467] uppercase">
                Leaderboard
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, showLeaderboard: true }))}
                  aria-pressed={settings.showLeaderboard}
                  className={`rounded-xl border-2 py-3 text-xs font-extrabold transition-colors sm:text-sm ${
                    settings.showLeaderboard
                      ? 'border-[#101828] bg-[#101828] text-white'
                      : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#98A2B3]'
                  }`}
                >
                  Between Rounds
                </button>
                <button
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, showLeaderboard: false }))}
                  aria-pressed={!settings.showLeaderboard}
                  className={`rounded-xl border-2 py-3 text-xs font-extrabold transition-colors sm:text-sm ${
                    !settings.showLeaderboard
                      ? 'border-[#101828] bg-[#101828] text-white'
                      : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#98A2B3]'
                  }`}
                >
                  End Only
                </button>
              </div>
            </div>

            {/* Match Format (Open, 1v1, 2v2, 3v3, 4v4) */}
            <div className="md:col-span-2">
              <span className="mb-2 block text-[11px] font-bold tracking-wider text-[#475467] uppercase">
                Match Format (Player Cap & Duels)
              </span>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {([
                  { label: 'Open (200)', maxPlayers: 200, teamMode: false, teamCount: 2 },
                  { label: '1v1', maxPlayers: 2, teamMode: false, teamCount: 2 },
                  { label: '2v2', maxPlayers: 4, teamMode: true, teamCount: 2 },
                  { label: '3v3', maxPlayers: 6, teamMode: true, teamCount: 2 },
                  { label: '4v4', maxPlayers: 8, teamMode: true, teamCount: 2 },
                ] as const).map(fmt => {
                  const active =
                    settings.maxPlayers === fmt.maxPlayers &&
                    settings.teamMode === fmt.teamMode &&
                    (!fmt.teamMode || settings.teamCount === fmt.teamCount)
                  return (
                    <button
                      key={fmt.label}
                      type="button"
                      onClick={() => {
                        setSettings(prev => ({
                          ...prev,
                          maxPlayers: fmt.maxPlayers,
                          teamMode: fmt.teamMode,
                          teamCount: fmt.teamCount,
                        }))
                        setTeamDraft(String(fmt.teamCount))
                      }}
                      aria-pressed={active}
                      className={`rounded-xl border-2 py-2.5 text-xs font-extrabold transition-colors sm:text-sm ${
                        active
                          ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                          : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#A5B4FC]'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  )
                })}
              </div>
              <p className="mt-1 text-[10px] font-medium text-[#667085]">
                {settings.maxPlayers === 200
                  ? 'Open room — up to 200 players can join.'
                  : `Capped at ${settings.maxPlayers} players (${settings.maxPlayers === 2 ? '1v1 head-to-head duel' : `${settings.maxPlayers / 2}v${settings.maxPlayers / 2} team match`}).`}
              </p>
            </div>

            {/* Mode */}
            <div>
              <span className="mb-2 block text-[11px] font-bold tracking-wider text-[#475467] uppercase">
                Mode (Solo or Custom Teams 2–12)
              </span>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                <button
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, teamMode: false }))}
                  aria-pressed={!settings.teamMode}
                  className={`rounded-xl border-2 py-3 text-xs font-extrabold transition-colors ${
                    !settings.teamMode
                      ? 'border-[#FF5A5F] bg-[#FF5A5F] text-white'
                      : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#FCA5A5]'
                  }`}
                >
                  Solo
                </button>
                {([2, 3, 4] as const).map(n => {
                  const active = settings.teamMode && settings.teamCount === n
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                    setSettings(prev => ({ ...prev, teamMode: true, teamCount: n }))
                    setTeamDraft(String(n))
                  }}
                      aria-pressed={active}
                      className={`rounded-xl border-2 py-3 text-xs font-extrabold transition-colors ${
                        active
                          ? 'border-[#FF5A5F] bg-[#FF5A5F] text-white'
                          : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#FCA5A5]'
                      }`}
                    >
                      {n}T
                    </button>
                  )
                })}
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Custom number of teams"
                  title="Custom number of teams (2–12)"
                  value={teamDraft}
                  onChange={e => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 2)
                    setTeamDraft(digits)
                    if (digits) {
                      const n = parseInt(digits, 10)
                      if (n >= 2 && n <= 12) {
                        setSettings(prev => ({ ...prev, teamMode: true, teamCount: n }))
                      }
                    }
                  }}
                  onBlur={() => {
                    const n = parseInt(teamDraft, 10)
                    const clamped =
                      Number.isFinite(n) && n >= 2 ? Math.min(12, n) : settings.teamCount
                    setSettings(prev => ({ ...prev, teamMode: true, teamCount: clamped }))
                    setTeamDraft(String(clamped))
                  }}
                  placeholder="2–12"
                  className={`w-full rounded-xl border-2 px-1.5 py-3 text-center text-xs font-extrabold tabular-nums focus:outline-none ${
                    settings.teamMode && settings.teamCount > 4
                      ? 'border-[#FF5A5F] bg-[#FFF1F1] text-[#D92D20]'
                      : 'border-[#D0D5DD] bg-white text-[#101828] focus:border-[#FF5A5F]'
                  }`}
                />
              </div>
              <p className="mt-1 text-[10px] font-medium text-[#667085]">
                {settings.teamMode
                  ? `Active: ${settings.teamCount} balanced teams.`
                  : 'Playing solo — click 2T/3T/4T or type 2–12 for custom teams.'}
              </p>
            </div>

            {/* Mid-Game Join */}
            <div>
              <span className="mb-2 block text-[11px] font-bold tracking-wider text-[#475467] uppercase">
                Mid-Game Join
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, allowLateJoin: true }))}
                  aria-pressed={settings.allowLateJoin}
                  className={`rounded-xl border-2 py-3 text-xs font-extrabold transition-colors sm:text-sm ${
                    settings.allowLateJoin
                      ? 'border-[#F5A623] bg-[#F5A623] text-[#101828]'
                      : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#FCD34D]'
                  }`}
                >
                  Allow Late Join
                </button>
                <button
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, allowLateJoin: false }))}
                  aria-pressed={!settings.allowLateJoin}
                  className={`rounded-xl border-2 py-3 text-xs font-extrabold transition-colors sm:text-sm ${
                    !settings.allowLateJoin
                      ? 'border-[#F5A623] bg-[#F5A623] text-[#101828]'
                      : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828] hover:border-[#FCD34D]'
                  }`}
                >
                  Lock Room
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Launch Bar */}
        <section className="flex flex-col gap-4 rounded-2xl border border-[#BFDBFE] bg-white p-5 shadow-[0_20px_50px_-34px_rgba(25,108,255,0.28)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wider text-[#667085] uppercase">
              Ready to launch
            </p>
            <p className="mt-1 text-base font-extrabold text-[#101828] sm:text-lg">
              {activeMode.label} · {activeCategory.label} · {count} questions · {settings.seconds}s
            </p>
            <p className="mt-0.5 text-xs font-medium text-[#667085]">
              {settings.teamMode ? `${settings.teamCount} Teams` : 'Solo Players'} ·{' '}
              {settings.speedScoring ? 'Speed scoring' : 'Fixed 1,000 pts'} ·{' '}
              {settings.showLeaderboard ? 'Leaderboard between rounds' : 'Leaderboard at end'}
            </p>
          </div>
          <button
            type="button"
            onClick={startGame}
            disabled={launching}
            className="btn-slide flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#196CFF] px-7 py-4 text-sm font-extrabold text-white transition-colors hover:bg-[#155EEF] disabled:opacity-60 sm:w-auto sm:text-base"
          >
            <span>{launching ? 'Starting Room…' : 'Start Live Room'}</span>
            <span aria-hidden="true" className="btn-arrow">
              →
            </span>
          </button>
        </section>
      </main>

      <Footer />
    </div>
  )
}
