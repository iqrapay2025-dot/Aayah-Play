'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { FLAT_CLUE_PALETTE, FlatClueIcon } from '@/components/FlatIcons'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { trackEvent } from '@/lib/analytics/client'
import { QUESTIONS } from '@/lib/game/questions'
import { writeSession } from '@/lib/game/session'
import {
  ALL_QUIZ_TYPES,
  GeneratorCategory,
  GeneratorMode,
  QUIZ_TYPE_LABELS,
  QuizQuestion,
  QuizType,
} from '@/lib/game/surahs'

type RoomSettings = {
  seconds: 15 | 20 | 30
  speedScoring: boolean
  showLeaderboard: boolean
  teamMode: boolean
  allowLateJoin: boolean
}

type SavedDeck = {
  id: string
  title: string
  questions: QuizQuestion[]
  settings: RoomSettings
  updatedAt: string
}

const OPTION_META = [
  { letter: 'A', badge: 'bg-[#196CFF] text-white', ring: 'border-[#196CFF]' },
  { letter: 'B', badge: 'bg-[#FF5A5F] text-white', ring: 'border-[#FF5A5F]' },
  { letter: 'C', badge: 'bg-[#0F9D7A] text-white', ring: 'border-[#0F9D7A]' },
  { letter: 'D', badge: 'bg-[#F5A623] text-[#101828]', ring: 'border-[#F5A623]' },
]

const CATEGORIES: { value: GeneratorCategory; label: string }[] = [
  { value: 'all', label: 'All 114 Surahs' },
  { value: 'juz-amma', label: 'Juz Amma (Juz 30)' },
  { value: 'animals', label: 'Animals & Creatures' },
  { value: 'nature', label: 'Nature & Cosmos' },
  { value: 'prophets', label: 'Prophets' },
  { value: 'makki', label: 'Makki Surahs' },
  { value: 'madani', label: 'Madani Surahs' },
]

const MODES: { value: GeneratorMode; label: string }[] = [
  { value: 'mixed', label: 'Mixed (All 10 Quiz Types)' },
  ...ALL_QUIZ_TYPES.map(t => ({ value: t as GeneratorMode, label: QUIZ_TYPE_LABELS[t] })),
]

function makeStarterDeck(): QuizQuestion[] {
  return QUESTIONS.map(q => ({
    clue: q.clue,
    prompt: 'Which Surah matches this clue?',
    options: [...q.options],
    answer: q.answer,
  }))
}

function parseCsvLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current.trim())
  return result
}

function parseUploadedDeck(text: string, filename: string): QuizQuestion[] {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.json')) {
    const raw = JSON.parse(text)
    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.questions) ? raw.questions : []
    const parsed: QuizQuestion[] = []
    for (const item of list) {
      if (!item || typeof item !== 'object') continue
      const clue = String(item.clue ?? '📖').trim().slice(0, 24) || '📖'
      const prompt = String(item.prompt ?? 'Which Surah matches this clue?').trim().slice(0, 140)
      const options = Array.isArray(item.options)
        ? item.options.slice(0, 4).map((o: unknown) => String(o ?? '').trim()).filter(Boolean)
        : []
      const answer = Number(item.answer ?? 0)
      if (options.length >= 2 && Number.isInteger(answer) && answer >= 0 && answer < options.length) {
        while (options.length < 4) options.push(`Option ${options.length + 1}`)
        parsed.push({ clue, prompt, options, answer })
      }
    }
    return parsed
  }

  // CSV format: clue,prompt,optionA,optionB,optionC,optionD,answerIndex(0-3 or 1-4 or A-D)
  const lines = text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
  const parsed: QuizQuestion[] = []
  for (let i = 0; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i])
    if (i === 0 && cols[0]?.toLowerCase() === 'clue') continue
    if (cols.length < 4) continue

    const clue = (cols[0] || '📖').slice(0, 24)
    const hasPromptCol = cols.length >= 7
    const prompt = hasPromptCol
      ? (cols[1] || 'Which Surah matches this clue?').slice(0, 140)
      : 'Which Surah matches this clue?'
    const optStart = hasPromptCol ? 2 : 1
    const options = cols.slice(optStart, optStart + 4).map(o => o.trim()).filter(Boolean)
    const rawAns = String(cols[optStart + 4] ?? '0').trim().toUpperCase()
    let answer = 0
    if (['A', 'B', 'C', 'D'].includes(rawAns)) {
      answer = 'ABCD'.indexOf(rawAns)
    } else {
      const n = Number(rawAns)
      if (Number.isInteger(n)) {
        answer = n >= 1 && n <= 4 && n >= options.length ? n - 1 : Math.max(0, Math.min(options.length - 1, n))
      }
    }
    if (options.length >= 2) {
      while (options.length < 4) options.push(`Option ${options.length + 1}`)
      parsed.push({ clue, prompt, options, answer: Math.min(answer, options.length - 1) })
    }
  }
  return parsed
}

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function CreateQuizClient() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState('Surah Emoji Classics')
  const [slides, setSlides] = useState<QuizQuestion[]>(makeStarterDeck)
  const [activeIdx, setActiveIdx] = useState(0)
  const [settings, setSettings] = useState<RoomSettings>({
    seconds: 20,
    speedScoring: true,
    showLeaderboard: true,
    teamMode: false,
    allowLateJoin: true,
  })
  const [savedDecks, setSavedDecks] = useState<SavedDeck[]>([])
  const [savingDeck, setSavingDeck] = useState(false)

  useEffect(() => {
    fetch('/api/decks', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d && Array.isArray(d.decks)) setSavedDecks(d.decks)
      })
      .catch(() => {})
  }, [])

  // Generator controls
  const [genCount, setGenCount] = useState(10)
  const [genCategory, setGenCategory] = useState<GeneratorCategory>('all')
  const [genMode, setGenMode] = useState<GeneratorMode>('mixed')
  const [useExternalApi, setUseExternalApi] = useState(false)
  const [generating, setGenerating] = useState(false)

  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [launching, setLaunching] = useState(false)

  const current = slides[activeIdx] ?? slides[0]

  const updateCurrent = (patch: Partial<QuizQuestion>) => {
    setSlides(prev =>
      prev.map((s, i) => (i === activeIdx ? { ...s, ...patch } : s))
    )
  }

  const updateOption = (optIdx: number, value: string) => {
    setSlides(prev =>
      prev.map((s, i) => {
        if (i !== activeIdx) return s
        const nextOpts = [...s.options]
        nextOpts[optIdx] = value
        return { ...s, options: nextOpts }
      })
    )
  }

  const addSlide = () => {
    const newSlide: QuizQuestion = {
      clue: '📖',
      prompt: 'Which Surah matches this clue?',
      options: ['Al-Fatihah', 'Al-Baqarah', 'Al-Ikhlas', 'An-Nas'],
      answer: 0,
    }
    setSlides(prev => {
      const next = [...prev, newSlide]
      setActiveIdx(next.length - 1)
      return next
    })
    setStatus({ kind: 'ok', text: 'Added a new slide.' })
  }

  const duplicateSlide = (idx: number) => {
    const target = slides[idx]
    if (!target) return
    const copy: QuizQuestion = { ...target, options: [...target.options] }
    setSlides(prev => {
      const next = [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]
      setActiveIdx(idx + 1)
      return next
    })
  }

  const deleteSlide = (idx: number) => {
    if (slides.length <= 1) {
      setStatus({ kind: 'err', text: 'A presentation needs at least 1 slide.' })
      return
    }
    setSlides(prev => prev.filter((_, i) => i !== idx))
    setActiveIdx(prev => Math.max(0, Math.min(prev, slides.length - 2)))
  }

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir
    if (targetIdx < 0 || targetIdx >= slides.length) return
    setSlides(prev => {
      const next = [...prev]
      ;[next[idx], next[targetIdx]] = [next[targetIdx], next[idx]]
      return next
    })
    setActiveIdx(targetIdx)
  }

  const runGenerator = async (replace: boolean) => {
    if (generating) return
    setGenerating(true)
    setStatus(null)
    try {
      const res = await fetch('/api/questions/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          count: genCount,
          category: genCategory,
          mode: genMode,
          source: useExternalApi ? 'alquran' : undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !Array.isArray(data.questions)) {
        setStatus({ kind: 'err', text: 'Could not generate questions. Please try again.' })
        return
      }
      if (replace) {
        setSlides(data.questions)
        setActiveIdx(0)
        setStatus({
          kind: 'ok',
          text: `Generated ${data.questions.length} fresh slides from ${data.totalSurahs} Surahs.`,
        })
      } else {
        setSlides(prev => {
          const combined = [...prev, ...data.questions].slice(0, 50)
          return combined
        })
        setStatus({
          kind: 'ok',
          text: `Appended ${data.questions.length} generated slides (max 50 per room).`,
        })
      }
    } catch {
      setStatus({ kind: 'err', text: 'Network error while generating questions.' })
    } finally {
      setGenerating(false)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const imported = parseUploadedDeck(text, file.name)
      if (imported.length === 0) {
        setStatus({
          kind: 'err',
          text: 'No valid questions found. Download a sample CSV or JSON to check the format.',
        })
        return
      }
      setSlides(prev => [...prev, ...imported].slice(0, 50))
      setStatus({
        kind: 'ok',
        text: `Imported ${imported.length} slide${imported.length === 1 ? '' : 's'} from ${file.name}.`,
      })
    } catch {
      setStatus({ kind: 'err', text: 'Could not read that file. Use valid CSV or JSON.' })
    }
  }

  const downloadSampleCsv = () => {
    const csv = [
      'clue,prompt,optionA,optionB,optionC,optionD,answer',
      '🐜,"Which Surah means The Ant?",An-Nahl,An-Naml,Al-Fil,Al-Qamar,1',
      '🐘,"Which Surah mentions the Elephant?",Al-Fil,Al-Baqarah,At-Tin,An-Naml,0',
      '🐝,"Which Surah means The Bee?",An-Naml,At-Tin,Al-Qamar,An-Nahl,3',
    ].join('\n')
    downloadFile('aayahplay-sample.csv', csv, 'text/csv;charset=utf-8')
  }

  const downloadSampleJson = () => {
    const json = JSON.stringify(
      {
        title: title || 'Custom Surah Quiz',
        questions: slides.slice(0, 3),
      },
      null,
      2
    )
    downloadFile('aayahplay-sample.json', json, 'application/json;charset=utf-8')
  }

  const saveDeck = async () => {
    if (savingDeck) return
    setSavingDeck(true)
    setStatus(null)
    try {
      const res = await fetch('/api/decks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || 'Custom Surah Quiz',
          questions: slides,
          settings,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatus({ kind: 'err', text: data.error ?? 'Could not save deck.' })
        return
      }
      if (data.deck) {
        setSavedDecks(prev => [data.deck as SavedDeck, ...prev])
        trackEvent('deck_saved', { title: data.deck.title, count: slides.length })
      }
      setStatus({ kind: 'ok', text: `Saved "${title.trim() || 'Custom Surah Quiz'}" to Saved Decks.` })
    } catch {
      setStatus({ kind: 'err', text: 'Network error while saving deck.' })
    } finally {
      setSavingDeck(false)
    }
  }

  const deleteSavedDeck = async (id: string) => {
    await fetch(`/api/decks?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {})
    setSavedDecks(prev => prev.filter(d => d.id !== id))
  }

  const loadSavedDeck = (deck: SavedDeck) => {
    setTitle(deck.title)
    setSlides(deck.questions.map(q => ({ ...q, options: [...q.options] })))
    setSettings({
      seconds: deck.settings.seconds,
      speedScoring: deck.settings.speedScoring,
      showLeaderboard: deck.settings.showLeaderboard,
      teamMode: Boolean(deck.settings.teamMode),
      allowLateJoin: deck.settings.allowLateJoin !== false,
    })
    setActiveIdx(0)
    setStatus({ kind: 'ok', text: `Loaded "${deck.title}" (${deck.questions.length} slides).` })
  }

  const launchLive = async () => {
    if (launching) return
    const cleaned = slides.map(s => ({
      ...(s.type ? { type: s.type } : {}),
      clue: (s.clues && s.clues.length > 0 ? s.clues.join(' ') : s.clue).trim() || '📖',
      ...(s.clues && s.clues.length > 0 ? { clues: s.clues.slice(0, 4) } : {}),
      prompt: (s.prompt ?? 'Which Surah matches this clue?').trim(),
      ...(s.arabic?.trim() ? { arabic: s.arabic.trim() } : {}),
      ...(s.translation?.trim() ? { translation: s.translation.trim() } : {}),
      ...(s.hint?.trim() ? { hint: s.hint.trim() } : {}),
      ...(s.audioUrl?.trim().startsWith('https://') ? { audioUrl: s.audioUrl.trim() } : {}),
      options: s.options.map(o => o.trim()).filter(Boolean).slice(0, 4),
      answer: s.answer,
      ...(s.explanation?.trim() ? { explanation: s.explanation.trim().slice(0, 260) } : {}),
    }))
    const invalidIdx = cleaned.findIndex(
      s => s.options.length < 2 || s.answer < 0 || s.answer >= s.options.length
    )
    if (invalidIdx >= 0) {
      setActiveIdx(invalidIdx)
      setStatus({
        kind: 'err',
        text: `Slide ${invalidIdx + 1} needs at least 2 filled options and a valid correct answer.`,
      })
      return
    }
    setLaunching(true)
    setStatus(null)
    try {
      const res = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          title: title.trim() || 'Custom Surah Quiz',
          questions: cleaned,
          settings,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatus({ kind: 'err', text: data.error ?? 'Could not launch room.' })
        return
      }
      writeSession(data.code, { host: data.host })
      router.push(`/play/${data.code}`)
    } catch {
      setStatus({ kind: 'err', text: 'Network error. Please try again.' })
    } finally {
      setLaunching(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#101828]">
      <Navbar />

      {/* Top Editor Action Bar */}
      <div className="border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/"
              className="hidden shrink-0 rounded-lg border border-[#E4E7EC] px-2.5 py-1.5 text-xs font-bold text-[#475467] hover:border-[#196CFF] hover:text-[#196CFF] sm:inline-flex"
            >
              ← Home
            </Link>
            <input
              aria-label="Presentation title"
              value={title}
              maxLength={80}
              onChange={e => setTitle(e.target.value)}
              placeholder="Untitled Surah Quiz"
              className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-base font-extrabold tracking-[-0.02em] text-[#101828] hover:border-[#E4E7EC] focus:border-[#196CFF] focus:bg-[#FAF9F6] focus:outline-none sm:text-lg"
            />
            <span className="shrink-0 rounded-full bg-[#EEF4FF] px-3 py-1 text-xs font-bold text-[#196CFF] tabular-nums">
              {slides.length} slide{slides.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,application/json,text/csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={saveDeck}
              disabled={savingDeck}
              className="btn-slide rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-bold text-[#101828] hover:border-[#0F9D7A] hover:bg-[#D1FAE5] disabled:opacity-60"
            >
              {savingDeck ? 'Saving…' : 'Save Deck'}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-slide rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-bold text-[#101828] hover:border-[#196CFF] hover:bg-[#EEF4FF]"
            >
              Upload CSV / JSON
            </button>
            <button
              type="button"
              onClick={() => runGenerator(false)}
              disabled={generating}
              className="btn-slide rounded-lg border border-[#D0D5DD] bg-[#FAF9F6] px-3.5 py-2 text-xs font-bold text-[#101828] hover:border-[#0F9D7A] hover:bg-[#D1FAE5] disabled:opacity-60"
            >
              {generating ? 'Generating…' : `+ Generate ${genCount}`}
            </button>
            <button
              type="button"
              onClick={launchLive}
              disabled={launching}
              className="btn-slide flex items-center gap-1.5 rounded-lg bg-[#196CFF] px-5 py-2 text-xs font-bold text-white hover:bg-[#155EEF] disabled:opacity-60 sm:text-sm"
            >
              <span>{launching ? 'Launching…' : 'Present Live'}</span>
              <span aria-hidden="true" className="btn-arrow">
                →
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Status Banner */}
      {status && (
        <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-semibold sm:text-sm ${
              status.kind === 'ok'
                ? 'border-[#A7F3D0] bg-[#D1FAE5] text-[#065F46]'
                : 'border-[#FECACA] bg-[#FFF1F1] text-[#B42318]'
            }`}
          >
            <span>{status.text}</span>
            <button
              type="button"
              onClick={() => setStatus(null)}
              className="font-bold opacity-70 hover:opacity-100"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Mentimeter-Style 3-Column Studio Workspace */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-5 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* LEFT SIDEBAR: Slide Navigator */}
        <aside className="flex flex-col rounded-2xl border border-[#E4E7EC] bg-white p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-bold tracking-wider text-[#475467] uppercase">
              Slides
            </h2>
            <button
              type="button"
              onClick={addSlide}
              className="rounded-lg bg-[#101828] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#1D2939]"
            >
              + Add Slide
            </button>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2 lg:max-h-[600px] lg:flex-col lg:overflow-y-auto lg:overflow-x-visible lg:pb-0">
            {slides.map((slide, idx) => {
              const active = idx === activeIdx
              return (
                <div
                  key={`${idx}-${slide.clue}-${slide.options[0]}`}
                  className={`group flex min-w-[170px] shrink-0 cursor-pointer flex-col rounded-xl border p-2.5 transition-all lg:min-w-0 ${
                    active
                      ? 'border-[#196CFF] bg-[#EEF4FF] ring-1 ring-[#196CFF]'
                      : 'border-[#E4E7EC] bg-[#FAF9F6] hover:border-[#93C5FD]'
                  }`}
                  onClick={() => setActiveIdx(idx)}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-extrabold text-[#667085] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#196CFF]">
                      <FlatClueIcon clue={slide.clues?.[0] ?? slide.clue} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#101828]">
                        {slide.options[slide.answer] || 'Unset'}
                      </p>
                      <p className="truncate text-[10px] text-[#667085]">
                        {slide.prompt || 'Which Surah?'}
                      </p>
                    </div>
                  </div>

                  {active && (
                    <div
                      className="mt-2 flex items-center justify-end gap-1 border-t border-[#DBEAFE] pt-2"
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => moveSlide(idx, -1)}
                        disabled={idx === 0}
                        title="Move up"
                        className="rounded px-1.5 py-0.5 text-[11px] font-bold text-[#475467] hover:bg-white disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSlide(idx, 1)}
                        disabled={idx === slides.length - 1}
                        title="Move down"
                        className="rounded px-1.5 py-0.5 text-[11px] font-bold text-[#475467] hover:bg-white disabled:opacity-30"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateSlide(idx)}
                        title="Duplicate slide"
                        className="rounded px-1.5 py-0.5 text-[11px] font-bold text-[#196CFF] hover:bg-white"
                      >
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSlide(idx)}
                        title="Delete slide"
                        className="rounded px-1.5 py-0.5 text-[11px] font-bold text-[#D92D20] hover:bg-white"
                      >
                        Del
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </aside>

        {/* CENTER STAGE: Slide Canvas Editor */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-7 lg:col-span-6">
          {current && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#101828] px-3 py-1 text-xs font-bold text-white">
                    Slide {activeIdx + 1} of {slides.length}
                  </span>
                  <select
                    aria-label="Quiz type"
                    value={current.type ?? 'multi-icon'}
                    onChange={e => {
                      const nextType = e.target.value as QuizType
                      if (nextType === 'makki-madani') {
                        updateCurrent({
                          type: nextType,
                          options: ['Makki', 'Madani'],
                          answer: 0,
                          prompt: 'Was this Surah revealed as Makki or Madani?',
                        })
                      } else {
                        updateCurrent({
                          type: nextType,
                          ...(current.options.length === 2
                            ? { options: ['Al-Fatihah', 'Al-Baqarah', 'Al-Ikhlas', 'An-Nas'], answer: 0 }
                            : {}),
                        })
                      }
                    }}
                    className="rounded-full border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-1 text-xs font-bold text-[#196CFF] focus:border-[#196CFF] focus:outline-none"
                  >
                    {ALL_QUIZ_TYPES.map(t => (
                      <option key={t} value={t}>
                        {QUIZ_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
                <span className="text-xs font-semibold text-[#667085]">
                  Click a letter badge to mark correct
                </span>
              </div>

              {/* Prompt Input */}
              <div>
                <label
                  htmlFor="slide-prompt"
                  className="mb-1.5 block text-xs font-bold tracking-wider text-[#344054] uppercase"
                >
                  Question Prompt
                </label>
                <input
                  id="slide-prompt"
                  maxLength={140}
                  value={current.prompt ?? ''}
                  onChange={e => updateCurrent({ prompt: e.target.value })}
                  placeholder="Which Surah matches this clue?"
                  className="w-full rounded-xl border border-[#D0D5DD] bg-[#FAF9F6] px-4 py-3 text-base font-bold text-[#101828] focus:border-[#196CFF] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Multi-Icon Combo Picker */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="slide-clue"
                    className="text-xs font-bold tracking-wider text-[#344054] uppercase"
                  >
                    Clue Icons <span className="font-medium normal-case text-[#667085]">(click up to 4 to combine)</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    {current.clues && current.clues.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (current.clues ?? []).slice(0, -1)
                            updateCurrent({ clues: next, clue: next.join(' ') || '📖' })
                          }}
                          className="rounded-md border border-[#E4E7EC] px-2 py-1 text-[11px] font-bold text-[#475467] hover:border-[#FF5A5F] hover:text-[#D92D20]"
                        >
                          Undo
                        </button>
                        <button
                          type="button"
                          onClick={() => updateCurrent({ clues: [], clue: '📖' })}
                          className="rounded-md border border-[#E4E7EC] px-2 py-1 text-[11px] font-bold text-[#475467] hover:border-[#FF5A5F] hover:text-[#D92D20]"
                        >
                          Clear
                        </button>
                      </>
                    )}
                    <input
                      id="slide-clue"
                      maxLength={24}
                      value={current.clue}
                      onChange={e => updateCurrent({ clue: e.target.value, clues: undefined })}
                      className="w-24 rounded-lg border border-[#D0D5DD] bg-[#FAF9F6] px-2 py-1 text-center text-sm font-bold text-[#101828] focus:border-[#196CFF] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mb-3 flex min-h-[96px] flex-wrap items-center justify-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] px-4 py-5">
                  {current.clues && current.clues.length > 0 ? (
                    current.clues.map((ic, idx) => (
                      <span key={`${ic}-${idx}`} className="flex items-center gap-2">
                        <span className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white text-[#196CFF]">
                          <FlatClueIcon clue={ic} className="h-8 w-8" />
                        </span>
                        {idx < current.clues!.length - 1 && (
                          <span className="text-xl font-extrabold text-[#196CFF]">+</span>
                        )}
                      </span>
                    ))
                  ) : (
                    <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white text-[#196CFF]">
                      <FlatClueIcon clue={current.clue || 'book'} className="h-9 w-9" />
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-8 gap-1.5">
                  {FLAT_CLUE_PALETTE.map(item => {
                    const icon = item.key
                    return (
                      <button
                        key={icon}
                        type="button"
                        title={item.label}
                        aria-label={item.label}
                        onClick={() => {
                          const existing = current.clues ?? (current.type === 'multi-icon' && current.clue ? [current.clue] : [])
                          if (current.type === 'multi-icon') {
                            const next = existing.length < 4 ? [...existing, icon] : [...existing.slice(1), icon]
                            updateCurrent({ clues: next, clue: next.join(' ') })
                          } else {
                            const next = existing.length > 0 && existing.length < 4 ? [...existing, icon] : [icon]
                            updateCurrent({ clues: next.length > 1 ? next : undefined, clue: next.join(' ') })
                          }
                        }}
                        className={`flex h-9 items-center justify-center rounded-lg border text-[#101828] transition-colors ${
                          current.clue.includes(icon) || current.clues?.includes(icon)
                            ? 'border-[#196CFF] bg-[#EEF4FF] text-[#196CFF]'
                            : 'border-[#E4E7EC] bg-white hover:border-[#93C5FD]'
                        }`}
                      >
                        <FlatClueIcon clue={icon} className="h-4.5 w-4.5" />
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Optional Ayah / Translation / Hint / Audio Fields */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                    Arabic Ayah <span className="font-medium normal-case text-[#667085]">(optional, RTL)</span>
                  </label>
                  <input
                    dir="rtl"
                    maxLength={360}
                    value={current.arabic ?? ''}
                    onChange={e => updateCurrent({ arabic: e.target.value })}
                    placeholder="بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"
                    className="font-arabic w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2.5 text-2xl text-[#101828] focus:border-[#196CFF] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                    English Meaning / Clue / Blank Text
                  </label>
                  <input
                    maxLength={360}
                    value={current.translation ?? ''}
                    onChange={e => updateCurrent({ translation: e.target.value })}
                    placeholder="In the name of Allah, the Entirely Merciful..."
                    className="w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm font-medium text-[#101828] focus:border-[#196CFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                    Hint Pill <span className="font-medium normal-case text-[#667085]">(optional)</span>
                  </label>
                  <input
                    maxLength={140}
                    value={current.hint ?? ''}
                    onChange={e => updateCurrent({ hint: e.target.value })}
                    placeholder="e.g. Juz 30 · Makki"
                    className="w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-medium text-[#101828] focus:border-[#196CFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                    Audio MP3 URL <span className="font-medium normal-case text-[#667085]">(https://)</span>
                  </label>
                  <input
                    maxLength={300}
                    value={current.audioUrl ?? ''}
                    onChange={e => updateCurrent({ audioUrl: e.target.value })}
                    placeholder="https://cdn.islamic.network/..."
                    className="w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-medium text-[#101828] focus:border-[#196CFF] focus:outline-none"
                  />
                </div>
                {current.audioUrl?.startsWith('https://') && (
                  <div className="sm:col-span-2">
                    <audio controls src={current.audioUrl} className="h-9 w-full" preload="none" />
                  </div>
                )}
              </div>

              {/* 4 Color-Coded Option Editors */}
              <div className="space-y-2.5">
                <span className="block text-xs font-bold tracking-wider text-[#344054] uppercase">
                  Answer Options
                </span>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {OPTION_META.map((meta, optIdx) => {
                    const isCorrect = current.answer === optIdx
                    return (
                      <div
                        key={meta.letter}
                        className={`flex items-center gap-2 rounded-xl border-2 p-2 transition-colors ${
                          isCorrect ? 'border-[#0F9D7A] bg-[#D1FAE5]/35' : 'border-[#E4E7EC] bg-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => updateCurrent({ answer: optIdx })}
                          title={isCorrect ? 'Correct answer' : 'Mark as correct answer'}
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold transition-colors ${
                            isCorrect ? 'bg-[#0F9D7A] text-white' : meta.badge
                          }`}
                        >
                          {isCorrect ? '✓' : meta.letter}
                        </button>
                        <input
                          aria-label={`Option ${meta.letter}`}
                          maxLength={40}
                          value={current.options[optIdx] ?? ''}
                          onChange={e => updateOption(optIdx, e.target.value)}
                          placeholder={`Option ${meta.letter}`}
                          className="min-w-0 flex-1 bg-transparent px-1 py-1.5 text-sm font-bold text-[#101828] focus:outline-none"
                        />
                      </div>
                    )
                  })}
                </div>
              </div>
              {/* Optional Post-Reveal Learning Note */}
              <div>
                <label
                  htmlFor="slide-explanation"
                  className="mb-1.5 block text-xs font-bold tracking-wider text-[#344054] uppercase"
                >
                  Post-Reveal Note <span className="font-medium normal-case text-[#667085]">(optional — auto-fills from 114-Surah DB if empty)</span>
                </label>
                <input
                  id="slide-explanation"
                  maxLength={220}
                  value={current.explanation ?? ''}
                  onChange={e => updateCurrent({ explanation: e.target.value })}
                  placeholder='e.g. Surah An-Naml (27) · Makki · 93 verses — "The Ant"'
                  className="w-full rounded-xl border border-[#D0D5DD] bg-[#FAF9F6] px-4 py-2.5 text-sm font-medium text-[#101828] focus:border-[#196CFF] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}
        </section>

        {/* RIGHT PANEL: Generator, Upload & Settings */}
        <aside className="space-y-5 lg:col-span-3">
          {/* Procedural Question Bank Generator */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
            <p className="text-[11px] font-bold tracking-[0.14em] text-[#0F9D7A] uppercase">
              Question Bank API
            </p>
            <h2 className="mt-1 text-base font-extrabold text-[#101828]">
              Generate from 114 Surahs
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#667085]">
              10,000+ randomized clue, meaning, and number combinations.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                  Category
                </label>
                <select
                  value={genCategory}
                  onChange={e => setGenCategory(e.target.value as GeneratorCategory)}
                  className="w-full rounded-lg border border-[#D0D5DD] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#101828] focus:border-[#196CFF] focus:outline-none"
                >
                  {CATEGORIES.map(c => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                  Question Style
                </label>
                <select
                  value={genMode}
                  onChange={e => setGenMode(e.target.value as GeneratorMode)}
                  className="w-full rounded-lg border border-[#D0D5DD] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#101828] focus:border-[#196CFF] focus:outline-none"
                >
                  {MODES.map(m => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                  Count
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[5, 10, 15, 20].map(n => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setGenCount(n)}
                      className={`rounded-lg border py-1.5 text-xs font-bold ${
                        genCount === n
                          ? 'border-[#101828] bg-[#101828] text-white'
                          : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#475467]">
                <input
                  type="checkbox"
                  checked={useExternalApi}
                  onChange={e => setUseExternalApi(e.target.checked)}
                  className="rounded border-[#D0D5DD] text-[#196CFF]"
                />
                <span>Sync with alquran.cloud API</span>
              </label>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => runGenerator(false)}
                  className="btn-slide rounded-lg bg-[#0F9D7A] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#0D8A6B] disabled:opacity-60"
                >
                  Append
                </button>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => runGenerator(true)}
                  className="btn-slide rounded-lg border border-[#D0D5DD] bg-[#FAF9F6] px-3 py-2.5 text-xs font-bold text-[#101828] hover:border-[#101828] disabled:opacity-60"
                >
                  Replace
                </button>
              </div>
            </div>
          </div>

          {/* Upload CSV / JSON */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
            <p className="text-[11px] font-bold tracking-[0.14em] text-[#FF5A5F] uppercase">
              Import Deck
            </p>
            <h2 className="mt-1 text-base font-extrabold text-[#101828]">
              Upload CSV or JSON
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#667085]">
              Bring your own custom questions in bulk. Supports up to 50 slides per live session.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-slide w-full rounded-lg bg-[#101828] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#1D2939]"
              >
                Choose File
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={downloadSampleCsv}
                  className="rounded-lg border border-[#D0D5DD] px-2 py-1.5 text-[11px] font-bold text-[#475467] hover:border-[#196CFF] hover:text-[#196CFF]"
                >
                  Sample CSV
                </button>
                <button
                  type="button"
                  onClick={downloadSampleJson}
                  className="rounded-lg border border-[#D0D5DD] px-2 py-1.5 text-[11px] font-bold text-[#475467] hover:border-[#196CFF] hover:text-[#196CFF]"
                >
                  Sample JSON
                </button>
              </div>
            </div>
          </div>

          {/* Session Settings */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
            <p className="text-[11px] font-bold tracking-[0.14em] text-[#196CFF] uppercase">
              Session Settings
            </p>
            <div className="mt-3 space-y-3">
              <div>
                <span className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                  Timer
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([15, 20, 30] as const).map(sec => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSettings(prev => ({ ...prev, seconds: sec }))}
                      className={`rounded-lg border py-1.5 text-xs font-bold ${
                        settings.seconds === sec
                          ? 'border-[#196CFF] bg-[#196CFF] text-white'
                          : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828]'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                  Scoring
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSettings(prev => ({ ...prev, speedScoring: true }))}
                    className={`rounded-lg border py-1.5 text-xs font-bold ${
                      settings.speedScoring
                        ? 'border-[#0F9D7A] bg-[#0F9D7A] text-white'
                        : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828]'
                    }`}
                  >
                    Speed
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings(prev => ({ ...prev, speedScoring: false }))}
                    className={`rounded-lg border py-1.5 text-xs font-bold ${
                      !settings.speedScoring
                        ? 'border-[#0F9D7A] bg-[#0F9D7A] text-white'
                        : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828]'
                    }`}
                  >
                    Fixed 1,000
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                  Leaderboards
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSettings(prev => ({ ...prev, showLeaderboard: true }))}
                    className={`rounded-lg border py-1.5 text-xs font-bold ${
                      settings.showLeaderboard
                        ? 'border-[#101828] bg-[#101828] text-white'
                        : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828]'
                    }`}
                  >
                    Show
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings(prev => ({ ...prev, showLeaderboard: false }))}
                    className={`rounded-lg border py-1.5 text-xs font-bold ${
                      !settings.showLeaderboard
                        ? 'border-[#101828] bg-[#101828] text-white'
                        : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828]'
                    }`}
                  >
                    End Only
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                  Team Mode
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSettings(prev => ({ ...prev, teamMode: false }))}
                    className={`rounded-lg border py-1.5 text-xs font-bold ${
                      !settings.teamMode
                        ? 'border-[#FF5A5F] bg-[#FF5A5F] text-white'
                        : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828]'
                    }`}
                  >
                    Solo
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings(prev => ({ ...prev, teamMode: true }))}
                    className={`rounded-lg border py-1.5 text-xs font-bold ${
                      settings.teamMode
                        ? 'border-[#FF5A5F] bg-[#FF5A5F] text-white'
                        : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828]'
                    }`}
                  >
                    Teams
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[11px] font-bold text-[#475467] uppercase">
                  Mid-Game Join
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSettings(prev => ({ ...prev, allowLateJoin: true }))}
                    className={`rounded-lg border py-1.5 text-xs font-bold ${
                      settings.allowLateJoin
                        ? 'border-[#F5A623] bg-[#F5A623] text-[#101828]'
                        : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828]'
                    }`}
                  >
                    Allow
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings(prev => ({ ...prev, allowLateJoin: false }))}
                    className={`rounded-lg border py-1.5 text-xs font-bold ${
                      !settings.allowLateJoin
                        ? 'border-[#F5A623] bg-[#F5A623] text-[#101828]'
                        : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828]'
                    }`}
                  >
                    Lock
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Saved Decks Library */}
          {savedDecks.length > 0 && (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
              <p className="text-[11px] font-bold tracking-[0.14em] text-[#475467] uppercase">
                Saved Decks
              </p>
              <div className="mt-3 space-y-2 max-h-56 overflow-y-auto">
                {savedDecks.map(deck => (
                  <div
                    key={deck.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => loadSavedDeck(deck)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-bold text-[#101828] hover:text-[#196CFF]">
                        {deck.title}
                      </p>
                      <p className="text-[10px] text-[#667085] tabular-nums">
                        {deck.questions.length} slides · {deck.settings.seconds}s
                      </p>
                    </button>
                    {!deck.id.startsWith('starter-') && (
                      <button
                        type="button"
                        onClick={() => deleteSavedDeck(deck.id)}
                        title="Delete saved deck"
                        className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold text-[#D92D20] hover:bg-white"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </main>

      <Footer />
    </div>
  )
}
