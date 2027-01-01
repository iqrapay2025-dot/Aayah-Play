'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArabicAwareText } from '@/components/ArabicAwareText'
import { BrandLogo } from '@/components/BrandLogo'
import { FlatCheckIcon, FlatClueIcon } from '@/components/FlatIcons'
import { MentimeterSwitch } from '@/components/MentimeterSwitch'
import { ThemeToggle } from '@/components/ThemeToggle'
import { trackEvent } from '@/lib/analytics/client'
import { formatScheduledDateTime } from '@/lib/game/calendar'
import { readRecentQuestionKeys, recordRecentQuestionKeys } from '@/lib/game/history'
import { writeSession } from '@/lib/game/session'
import { GeneratorCategory, GeneratorMode } from '@/lib/game/surahs'
import { PRESENTER_THEMES, PresenterThemeId, getTheme } from '@/lib/game/themes'

type RoomSettings = {
  seconds: 10 | 15 | 20 | 30
  speedScoring: boolean
  showLeaderboard: boolean
  leaderboardSeconds: 10 | 15
  teamMode: boolean
  teamCount: number
  maxPlayers: number
  allowLateJoin: boolean
  autoAdvance: boolean
  hideResults: boolean
  theme: PresenterThemeId
}

type InspectorTab = 'edit' | 'themes' | 'interactivity'
type PreviewSlide = 'lobby' | 'question' | 'reveal' | 'leaderboard'
type ViewMode = 'create' | 'preview'
type SettingsModalTab = 'pace' | 'audience' | 'quiz'

const TIMER_STEPS = [10, 15, 20, 30] as const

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
  { letter: 'A', hex: '#3B66F5' },
  { letter: 'B', hex: '#E85D75' },
  { letter: 'C', hex: '#00A88F' },
  { letter: 'D', hex: '#F4A62A' },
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
  { value: 'ramadan-fiqh', label: 'Ramadan & Fiqh', desc: 'Fasting, Salah, Zakah & Hajj' },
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
  { value: 'ramadan-fiqh', label: 'Ramadan & Fiqh', desc: 'Fasting, Salah, Zakah & Hajj' },
  { value: 'general-all', label: 'Math, English & 2026', desc: 'General Knowledge mix' },
  { value: 'animals', label: 'Animals & Creatures', desc: 'Themed Surahs' },
  { value: 'nature', label: 'Nature & Cosmos', desc: 'Sun, moon & earth' },
  { value: 'prophets', label: 'Prophets', desc: 'Stories & lives' },
  { value: 'makki', label: 'Makki Surahs', desc: 'Revealed in Makkah' },
  { value: 'madani', label: 'Madani Surahs', desc: 'Revealed in Madinah' },
]

const MATCH_FORMATS = [
  { label: 'Open', maxPlayers: 1000, teamMode: false, teamCount: 2 },
  { label: '1v1', maxPlayers: 2, teamMode: false, teamCount: 2 },
  { label: '2v2', maxPlayers: 4, teamMode: true, teamCount: 2 },
  { label: '3v3', maxPlayers: 6, teamMode: true, teamCount: 2 },
  { label: '4v4', maxPlayers: 8, teamMode: true, teamCount: 2 },
] as const

const SLIDE_ITEMS: { id: PreviewSlide; label: string; short: string }[] = [
  { id: 'lobby', label: 'Join Lobby', short: 'Lobby' },
  { id: 'question', label: 'Quiz Question', short: 'Question' },
  { id: 'reveal', label: 'Answer Reveal', short: 'Reveal' },
  { id: 'leaderboard', label: 'Leaderboard', short: 'Ranks' },
]

const SAMPLE_SOLO_BOARD = [
  { name: 'Amina', pct: 94, color: '#3B66F5' },
  { name: 'Yusuf', pct: 81, color: '#00A88F' },
  { name: 'Bilal', pct: 68, color: '#E85D75' },
  { name: 'Zainab', pct: 56, color: '#F4A62A' },
]

const SAMPLE_TEAM_COLORS = ['#3B66F5', '#00A88F', '#E85D75', '#F4A62A']
const SAMPLE_REVEAL_VOTES = [14, 5, 3, 2]
const SAMPLE_LOBBY_DOTS = ['#3B66F5', '#00A88F', '#E85D75', '#F4A62A', '#4F46E5']

function GearIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  )
}

function EditSlidersIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </svg>
  )
}

function InteractivityIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

function ThemesIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="9" cy="10" r="1.2" fill="currentColor" />
      <circle cx="14.5" cy="9" r="1.2" fill="currentColor" />
      <circle cx="15.5" cy="14" r="1.2" fill="currentColor" />
      <circle cx="9.5" cy="15" r="1.2" fill="currentColor" />
    </svg>
  )
}

function ShareIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  )
}

function ClockIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

function CalendarIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="18" rx="3" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}

function toLocalDateInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function toLocalTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function getDefaultScheduleInputs(): { date: string; time: string } {
  const now = new Date()
  const tonight = new Date(now)
  tonight.setHours(20, 30, 0, 0)
  const target =
    tonight.getTime() - now.getTime() > 30 * 60 * 1000
      ? tonight
      : new Date(tonight.getTime() + 24 * 60 * 60 * 1000)
  return {
    date: toLocalDateInput(target),
    time: toLocalTimeInput(target),
  }
}

function parseScheduleTimestamp(dateStr: string, timeStr: string): number | null {
  if (!dateStr || !timeStr) return null
  const [y, m, d] = dateStr.split('-').map(Number)
  const [hh, mm] = timeStr.split(':').map(Number)
  if (![y, m, d, hh, mm].every(Number.isFinite)) return null
  const dt = new Date(y, m - 1, d, hh, mm, 0, 0)
  const ms = dt.getTime()
  return Number.isFinite(ms) ? ms : null
}

function PlayTriangleIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M6.5 4.8a1 1 0 0 1 1.52-.85l11.2 7.2a1 1 0 0 1 0 1.7l-11.2 7.2A1 1 0 0 1 6.5 19.2V4.8Z" />
    </svg>
  )
}

function ArrowLeftIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  )
}

export function CreateQuizClient() {
  const router = useRouter()

  const [mode, setMode] = useState<GeneratorMode>('mixed')
  const [category, setCategory] = useState<GeneratorCategory>('all-mixed')
  const [count, setCount] = useState<number>(10)
  const [countDraft, setCountDraft] = useState<string>('10')
  const [teamDraft, setTeamDraft] = useState<string>('2')
  const [customTitle, setCustomTitle] = useState<string>('')
  const [viewMode, setViewMode] = useState<ViewMode>('create')
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('edit')
  const [previewSlide, setPreviewSlide] = useState<PreviewSlide>('question')
  const [previewPicked, setPreviewPicked] = useState<number | null>(null)
  const [showFormatPicker, setShowFormatPicker] = useState(false)
  const [settingsModalOpen, setSettingsModalOpen] = useState(false)
  const [settingsModalTab, setSettingsModalTab] = useState<SettingsModalTab>('pace')
  const [shareOpen, setShareOpen] = useState(false)
  const [copiedJoinLink, setCopiedJoinLink] = useState(false)
  const shareRef = useRef<HTMLDivElement>(null)

  const [settings, setSettings] = useState<RoomSettings>({
    seconds: 20,
    speedScoring: true,
    showLeaderboard: true,
    leaderboardSeconds: 10,
    teamMode: false,
    teamCount: 2,
    maxPlayers: 1000,
    allowLateJoin: true,
    autoAdvance: true,
    hideResults: false,
    theme: 'alabaster',
  })
  const [launching, setLaunching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false)
  const [scheduleDate, setScheduleDate] = useState<string>(() => getDefaultScheduleInputs().date)
  const [scheduleTime, setScheduleTime] = useState<string>(() => getDefaultScheduleInputs().time)
  const [scheduleError, setScheduleError] = useState<string | null>(null)
  const [localTimeZone, setLocalTimeZone] = useState<string>('')

  useEffect(() => {
    try {
      setLocalTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || '')
    } catch {
      setLocalTimeZone('')
    }
  }, [])

  // Close settings modal / schedule modal / share popover on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsModalOpen(false)
        setScheduleModalOpen(false)
        setShareOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Close share popover when clicking outside
  useEffect(() => {
    if (!shareOpen) return
    const onDown = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShareOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [shareOpen])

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
  const activeTheme = getTheme(settings.theme)
  const defaultTitle = `${activeMode.label} · ${activeCategory.label}`
  const timerIndex = Math.max(0, TIMER_STEPS.indexOf(settings.seconds))

  const selectMode = (nextMode: GeneratorMode) => {
    setMode(nextMode)
    setPreviewSlide('question')
    setPreviewPicked(null)
    setShowFormatPicker(false)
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
      category === 'ramadan-fiqh' ||
      category.startsWith('general-') ||
      category.startsWith('hadith-') ||
      category.startsWith('sahabah-')
    ) {
      setCategory('all')
    }
  }

  const copyJoinLink = async () => {
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://aayahplay.com'
      await navigator.clipboard.writeText(`${origin}/join`)
      setCopiedJoinLink(true)
      setTimeout(() => setCopiedJoinLink(false), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  const bumpQuestions = () => {
    const next = Math.min(50, count + 5)
    setCount(next)
    setCountDraft(String(next))
  }

  const startGame = async (scheduledFor?: number) => {
    if (launching) return
    setLaunching(true)
    setError(null)
    setScheduleError(null)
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
        const msg = genData.error ?? 'Could not prepare questions. Please try again.'
        if (scheduledFor) setScheduleError(msg)
        else setError(msg)
        return
      }

      const roomRes = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          title: customTitle.trim() || defaultTitle,
          questions: genData.questions,
          settings,
          ...(scheduledFor ? { scheduledFor } : {}),
        }),
      })
      const room = await roomRes.json().catch(() => ({}))
      if (!roomRes.ok || !room.code || !room.host) {
        const msg = room.error ?? 'Could not launch the room. Please try again.'
        if (scheduledFor) setScheduleError(msg)
        else setError(msg)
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
        scheduled: Boolean(scheduledFor),
      })

      writeSession(room.code, {
        host: room.host,
        ...(scheduledFor ? { expiresAt: scheduledFor + 24 * 60 * 60 * 1000 } : {}),
      })
      setScheduleModalOpen(false)
      router.push(`/play/${room.code}`)
    } catch {
      const msg = 'Network error while starting the room. Please try again.'
      if (scheduledFor) setScheduleError(msg)
      else setError(msg)
    } finally {
      setLaunching(false)
    }
  }

  const openScheduleModal = () => {
    const parsed = parseScheduleTimestamp(scheduleDate, scheduleTime)
    if (!parsed || parsed < Date.now() + 2 * 60 * 1000) {
      const defaults = getDefaultScheduleInputs()
      setScheduleDate(defaults.date)
      setScheduleTime(defaults.time)
    }
    setScheduleError(null)
    setScheduleModalOpen(true)
  }

  const handleConfirmSchedule = async (e: React.FormEvent) => {
    e.preventDefault()
    const targetMs = parseScheduleTimestamp(scheduleDate, scheduleTime)
    const nowMs = Date.now()
    if (!targetMs) {
      setScheduleError('Choose a valid date and time.')
      return
    }
    if (targetMs < nowMs + 2 * 60 * 1000) {
      setScheduleError('Scheduled start time must be at least 2 minutes from now.')
      return
    }
    if (targetMs > nowMs + 30 * 24 * 60 * 60 * 1000) {
      setScheduleError('Quizzes can be scheduled up to 30 days in advance.')
      return
    }
    await startGame(targetMs)
  }

  const applySchedulePreset = (target: Date) => {
    setScheduleDate(toLocalDateInput(target))
    setScheduleTime(toLocalTimeInput(target))
    setScheduleError(null)
  }

  const schedulePreviewMs = parseScheduleTimestamp(scheduleDate, scheduleTime)
  const nowDate = new Date()
  const todayLocal = toLocalDateInput(nowDate)
  const maxDateLocal = toLocalDateInput(new Date(nowDate.getTime() + 30 * 24 * 60 * 60 * 1000))
  const tonightPreset = new Date(nowDate)
  tonightPreset.setHours(20, 30, 0, 0)
  const showTonightPreset = tonightPreset.getTime() - nowDate.getTime() > 15 * 60 * 1000
  const tomorrowPreset = new Date(nowDate)
  tomorrowPreset.setDate(nowDate.getDate() + 1)
  tomorrowPreset.setHours(20, 30, 0, 0)
  const saturdayPreset = new Date(nowDate)
  const daysToSat = (6 - nowDate.getDay() + 7) % 7
  saturdayPreset.setDate(nowDate.getDate() + (daysToSat === 0 ? 7 : daysToSat))
  saturdayPreset.setHours(20, 30, 0, 0)
  if (daysToSat === 0) {
    const todaySat = new Date(nowDate)
    todaySat.setHours(20, 30, 0, 0)
    if (todaySat.getTime() - nowDate.getTime() > 15 * 60 * 1000) {
      saturdayPreset.setTime(todaySat.getTime())
    }
  }

  const capacityCaption =
    settings.maxPlayers >= 1000
      ? 'Up to 1,000 players'
      : settings.maxPlayers === 2
        ? '1v1 duel · 2 players'
        : `${settings.maxPlayers / 2}v${settings.maxPlayers / 2} · ${settings.maxPlayers} players`

  const teamPreviewRows = settings.teamMode
    ? Array.from({ length: Math.min(4, settings.teamCount) }, (_, i) => ({
        name: `Team ${i + 1}`,
        pct: [92, 79, 64, 52][i] ?? 48,
        color: SAMPLE_TEAM_COLORS[i % SAMPLE_TEAM_COLORS.length],
      }))
    : SAMPLE_SOLO_BOARD

  const renderTimerSlider = () => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#101828]">
          <ClockIcon className="h-3.5 w-3.5 text-[#667085]" />
          <span>Time to answer</span>
        </span>
        <span className="rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#196CFF] tabular-nums">
          {settings.seconds}s
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={3}
        step={1}
        aria-label="Time to answer in seconds"
        value={timerIndex}
        onChange={e => {
          const idx = Number(e.target.value)
          const next = TIMER_STEPS[idx] ?? 20
          setSettings(prev => ({ ...prev, seconds: next }))
        }}
        className="menti-range w-full"
      />
      <div className="flex items-center justify-between px-0.5">
        {TIMER_STEPS.map(sec => {
          const active = settings.seconds === sec
          return (
            <button
              key={sec}
              type="button"
              onClick={() => setSettings(prev => ({ ...prev, seconds: sec }))}
              className={`text-[11px] font-bold tabular-nums transition-colors ${
                active ? 'text-[#196CFF]' : 'text-[#667085] hover:text-[#101828]'
              }`}
            >
              {sec}s
            </button>
          )
        })}
      </div>
    </div>
  )

  const renderCountControl = () => (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-[#101828]">Number of questions</span>
        <span className="text-[11px] font-semibold text-[#667085] tabular-nums">{count} ready</span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="grid flex-1 grid-cols-4 gap-0.5 rounded-lg bg-[#F1F2F6] p-1">
          {([5, 10, 15, 20] as const).map(n => {
            const active = count === n
            return (
              <button
                key={n}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setCount(n)
                  setCountDraft(String(n))
                }}
                className={`rounded-md py-1.5 text-xs font-bold tabular-nums transition-all ${
                  active
                    ? 'bg-white text-[#101828] shadow-sm'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                {n}
              </button>
            )
          })}
        </div>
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
          className="h-[36px] w-14 shrink-0 rounded-lg border border-[#D0D5DD] bg-white px-2 text-center text-xs font-bold text-[#101828] tabular-nums focus:border-[#196CFF] focus:outline-none"
        />
      </div>
    </div>
  )

  const renderMatchFormatControl = () => (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-[#101828]">Match format</span>
        <span className="text-[11px] font-medium text-[#667085] tabular-nums">
          {capacityCaption}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-0.5 rounded-lg bg-[#F1F2F6] p-1">
        {MATCH_FORMATS.map(fmt => {
          const active =
            settings.maxPlayers === fmt.maxPlayers &&
            settings.teamMode === fmt.teamMode &&
            (!fmt.teamMode || settings.teamCount === fmt.teamCount)
          return (
            <button
              key={fmt.label}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setSettings(prev => ({
                  ...prev,
                  maxPlayers: fmt.maxPlayers,
                  teamMode: fmt.teamMode,
                  teamCount: fmt.teamCount,
                }))
                setTeamDraft(String(fmt.teamCount))
              }}
              className={`rounded-md py-1.5 text-xs font-bold transition-all ${
                active
                  ? 'bg-white text-[#101828] shadow-sm'
                  : 'text-[#475467] hover:text-[#101828]'
              }`}
            >
              {fmt.label}
            </button>
          )
        })}
      </div>
    </div>
  )

  const renderTeamControl = () => (
    <div className="space-y-2.5">
      <MentimeterSwitch
        checked={settings.teamMode}
        onChange={next => setSettings(prev => ({ ...prev, teamMode: next }))}
        label="Team competition"
        description="Group players into balanced teams"
      />
      {settings.teamMode && (
        <div className="menti-hero-rise flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF9F6] px-3 py-2">
          <span className="text-[12px] font-medium text-[#475467]">Number of teams</span>
          <div className="flex items-center gap-1.5">
            <div className="grid w-28 grid-cols-3 gap-0.5 rounded-md bg-[#F1F2F6] p-0.5">
              {([2, 3, 4] as const).map(n => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={settings.teamCount === n}
                  onClick={() => {
                    setSettings(prev => ({ ...prev, teamMode: true, teamCount: n }))
                    setTeamDraft(String(n))
                  }}
                  className={`rounded py-1 text-[11px] font-bold tabular-nums transition-all ${
                    settings.teamCount === n
                      ? 'bg-white text-[#101828] shadow-sm'
                      : 'text-[#475467] hover:text-[#101828]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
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
              className="h-[28px] w-11 rounded-md border border-[#D0D5DD] bg-white px-1 text-center text-[11px] font-bold text-[#101828] tabular-nums focus:border-[#196CFF] focus:outline-none"
            />
          </div>
        </div>
      )}
    </div>
  )

  const renderLeaderboardControl = () => (
    <div className="space-y-2.5">
      <MentimeterSwitch
        checked={settings.showLeaderboard}
        onChange={next => setSettings(prev => ({ ...prev, showLeaderboard: next }))}
        label="Show leaderboard"
        description={
          settings.showLeaderboard ? 'After every question' : 'Final podium only'
        }
      />
      {settings.showLeaderboard && (
        <div className="menti-hero-rise flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF9F6] px-3 py-2">
          <span className="text-[12px] font-medium text-[#475467]">Leaderboard duration</span>
          <div className="grid w-24 grid-cols-2 gap-0.5 rounded-md bg-[#F1F2F6] p-0.5">
            {([10, 15] as const).map(sec => (
              <button
                key={sec}
                type="button"
                aria-pressed={settings.leaderboardSeconds === sec}
                onClick={() => setSettings(prev => ({ ...prev, leaderboardSeconds: sec }))}
                className={`rounded py-1 text-[11px] font-bold tabular-nums transition-all ${
                  settings.leaderboardSeconds === sec
                    ? 'bg-white text-[#101828] shadow-sm'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div className="flex min-h-screen flex-col bg-[#F1F2F6] text-[#101828] lg:h-screen lg:overflow-hidden">
      {/* ==================== MENTIMETER 2025/2026 TOP BAR ==================== */}
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-3 sm:px-5">
        {/* Left Cluster: Back + Wordmark + Top-Left Gear (Presentation Settings) + Title */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
          <Link
            href="/"
            aria-label="Back to Home"
            title="Back to Home"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#475467] transition-colors hover:bg-[#F1F2F6] hover:text-[#101828]"
          >
            <ArrowLeftIcon className="h-4 w-4" />
          </Link>

          <Link
            href="/"
            className="hidden shrink-0 items-center sm:inline-flex"
          >
            <BrandLogo size="sm" />
          </Link>

          <span className="hidden h-5 w-px shrink-0 bg-[#E5E7EB] sm:block" aria-hidden="true" />

          {/* Top-Left Gear Button — Opens Presentation Settings Modal */}
          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            aria-label="Presentation settings"
            title="Presentation settings"
            className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-all active:scale-95 ${
              settingsModalOpen
                ? 'bg-[#EEF4FF] text-[#196CFF]'
                : 'text-[#475467] hover:bg-[#F1F2F6] hover:text-[#101828]'
            }`}
          >
            <GearIcon className="h-[18px] w-[18px]" />
          </button>

          <div className="min-w-0 flex-1 max-w-xs xl:max-w-sm">
            <input
              type="text"
              value={customTitle}
              onChange={e => setCustomTitle(e.target.value)}
              maxLength={60}
              aria-label="Quiz session title"
              placeholder={defaultTitle}
              className="w-full truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-bold tracking-[-0.015em] text-[#101828] placeholder:text-[#101828] transition-colors hover:bg-[#F1F2F6] focus:border-[#196CFF] focus:bg-[#FAF9F6] focus:outline-none"
            />
            <p className="truncate px-1.5 text-[11px] font-medium text-[#667085] tabular-nums">
              {count} Q · {settings.seconds}s · Non-repeating
            </p>
          </div>
        </div>

        {/* Center Cluster: Mentimeter's Signature Create / Preview Tabs */}
        <nav
          aria-label="Workspace view"
          className="hidden h-full shrink-0 items-center gap-6 md:flex"
        >
          {([
            { id: 'create', label: 'Create' },
            { id: 'preview', label: 'Preview' },
          ] as const).map(tab => {
            const active = viewMode === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setViewMode(tab.id)
                  if (tab.id === 'preview') setPreviewSlide('question')
                }}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-full cursor-pointer items-center px-1 text-[13px] font-bold transition-colors ${
                  active ? 'text-[#196CFF]' : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-t-full bg-[#196CFF]" />
                )}
              </button>
            )
          })}
        </nav>

        {/* Right Cluster: Share Popover + ThemeToggle + Present CTA */}
        <div className="flex flex-1 shrink-0 items-center justify-end gap-2">
          <div ref={shareRef} className="relative hidden min-[420px]:block">
            <button
              type="button"
              onClick={() => setShareOpen(v => !v)}
              aria-expanded={shareOpen}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-2.5 text-xs font-bold text-[#101828] transition-colors hover:bg-[#F1F2F6] active:scale-[0.98] sm:h-9 sm:px-3.5"
            >
              <ShareIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>

            {shareOpen && (
              <div className="menti-modal-in absolute top-full right-0 z-40 mt-2 w-72 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-[0_20px_50px_-16px_rgba(16,24,40,0.28)]">
                <p className="text-xs font-extrabold text-[#101828]">Share with participants</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#667085]">
                  When you click <strong className="text-[#101828]">Present</strong>, a live 6-digit code and QR code appear instantly. Anyone can join at{' '}
                  <strong className="text-[#101828]">aayahplay.com/join</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => void copyJoinLink()}
                  className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#EEF4FF] px-3 py-2 text-xs font-bold text-[#196CFF] transition-colors hover:bg-[#DBEAFE]"
                >
                  {copiedJoinLink ? (
                    <>
                      <FlatCheckIcon className="h-3.5 w-3.5" />
                      <span>Join link copied!</span>
                    </>
                  ) : (
                    <span>Copy Join Page Link</span>
                  )}
                </button>
              </div>
            )}
          </div>

          <ThemeToggle />

          <button
            type="button"
            onClick={openScheduleModal}
            disabled={launching}
            title="Schedule quiz for later"
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-2.5 text-xs font-bold text-[#101828] transition-colors hover:border-[#196CFF] hover:text-[#196CFF] active:scale-[0.98] disabled:opacity-60 sm:h-9 sm:px-3.5"
          >
            <CalendarIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Schedule</span>
          </button>

          <button
            type="button"
            onClick={() => void startGame()}
            disabled={launching}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#196CFF] px-4 text-xs font-bold text-white transition-all hover:bg-[#155EEF] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 sm:h-9 sm:px-5 sm:text-sm"
          >
            <PlayTriangleIcon className="h-3 w-3" />
            <span>{launching ? 'Starting…' : 'Present'}</span>
          </button>
        </div>
      </header>

      {/* Mobile Create / Preview Segmented Strip */}
      <div className="border-b border-[#E5E7EB] bg-white px-3 py-1.5 md:hidden">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F1F2F6] p-1">
          {([
            { id: 'create', label: 'Create' },
            { id: 'preview', label: 'Preview' },
          ] as const).map(tab => {
            const active = viewMode === tab.id
            return (
              <button
                key={`m-${tab.id}`}
                type="button"
                onClick={() => {
                  setViewMode(tab.id)
                  if (tab.id === 'preview') setPreviewSlide('question')
                }}
                className={`rounded-md py-1.5 text-xs font-bold transition-all ${
                  active ? 'bg-white text-[#196CFF] shadow-sm' : 'text-[#475467]'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* ==================== FLOATING 3-PANE MENTIMETER WORKSPACE ==================== */}
      <div
        className={`flex flex-1 flex-col lg:min-h-0 lg:flex-row lg:overflow-hidden ${
          viewMode === 'create' ? 'lg:gap-3 lg:p-3' : 'lg:p-6'
        }`}
      >
        {/* LEFT PANE — FLOATING SLIDE FILMSTRIP */}
        {viewMode === 'create' && (
          <aside
            aria-label="Quiz slide preview list"
            className="hidden shrink-0 flex-col bg-white lg:flex lg:w-[212px] lg:rounded-2xl lg:border lg:border-[#E5E7EB] lg:shadow-[0_2px_12px_-4px_rgba(16,24,40,0.06)]"
          >
            <div className="border-b border-[#E5E7EB] p-3">
              <button
                type="button"
                onClick={bumpQuestions}
                disabled={count >= 50}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#101828] px-3.5 py-2 text-xs font-bold text-white transition-all hover:bg-[#1D2939] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span aria-hidden="true" className="text-sm leading-none">+</span>
                <span>{count >= 50 ? 'Max 50 Q' : '5 Questions'}</span>
              </button>
              <div className="mt-2 flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold text-[#667085]">Slide flow</span>
                <span className="rounded-full bg-[#F1F2F6] px-2 py-0.5 text-[10px] font-bold text-[#475467] tabular-nums">
                  {count} Q
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
              {SLIDE_ITEMS.map((item, idx) => {
                const active = previewSlide === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreviewSlide(item.id)}
                    aria-current={active ? 'true' : undefined}
                    className="group flex w-full cursor-pointer items-start gap-2 text-left transition-transform duration-150 hover:-translate-y-0.5 focus:outline-none"
                  >
                    <span
                      className={`mt-1 w-3 shrink-0 text-right text-[11px] font-semibold tabular-nums ${
                        active ? 'text-[#196CFF]' : 'text-[#667085]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`relative aspect-[16/9] w-full overflow-hidden rounded-lg border transition-all ${
                          active
                            ? 'ring-2 ring-[#196CFF] ring-offset-1'
                            : 'group-hover:border-[#93C5FD]'
                        }`}
                        style={{
                          backgroundColor: activeTheme.bg,
                          borderColor: active ? '#196CFF' : activeTheme.border,
                        }}
                      >
                        {item.id === 'lobby' && (
                          <div className="flex h-full flex-col items-center justify-center gap-1 p-2">
                            <span
                              className="text-[9px] font-extrabold tracking-widest tabular-nums"
                              style={{ color: activeTheme.text }}
                            >
                              482 910
                            </span>
                            <div className="flex items-center gap-1">
                              {SAMPLE_LOBBY_DOTS.slice(0, 4).map(dot => (
                                <span
                                  key={dot}
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: dot }}
                                />
                              ))}
                            </div>
                          </div>
                        )}

                        {item.id === 'question' && (
                          <div className="flex h-full flex-col justify-between p-2">
                            <div className="flex items-start justify-between gap-1">
                              <span
                                className="h-1.5 w-16 rounded-full opacity-70"
                                style={{ backgroundColor: activeTheme.text }}
                              />
                              <span
                                className="flex h-4 w-4 items-center justify-center rounded-full border border-[#3B66F5] text-[7px] font-bold tabular-nums"
                                style={{ color: activeTheme.text }}
                              >
                                {settings.seconds}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                              {OPTION_META.map(m => (
                                <span
                                  key={m.letter}
                                  className="flex h-2.5 items-center gap-0.5 rounded-[3px] px-1"
                                  style={{ backgroundColor: activeTheme.surface }}
                                >
                                  <span
                                    className="h-1 w-1 rounded-full"
                                    style={{ backgroundColor: m.hex }}
                                  />
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {item.id === 'reveal' && (
                          <div className="flex h-full flex-col justify-end p-2">
                            {settings.hideResults ? (
                              <div className="flex h-full items-center justify-center">
                                <span
                                  className="rounded px-1.5 py-0.5 text-[7px] font-bold"
                                  style={{
                                    backgroundColor: activeTheme.surface,
                                    color: activeTheme.muted,
                                  }}
                                >
                                  Hidden
                                </span>
                              </div>
                            ) : (
                              <div className="flex h-full items-end justify-center gap-1.5 pt-2">
                                {OPTION_META.map((m, i) => (
                                  <span
                                    key={m.letter}
                                    className="w-2.5 rounded-t-[2px]"
                                    style={{
                                      height: `${[75, 36, 26, 18][i]}%`,
                                      backgroundColor: m.hex,
                                    }}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {item.id === 'leaderboard' && (
                          <div className="flex h-full flex-col justify-center gap-1 p-2">
                            {teamPreviewRows.slice(0, 3).map(row => (
                              <span
                                key={row.name}
                                className="block h-1.5 rounded-full"
                                style={{
                                  width: `${row.pct}%`,
                                  backgroundColor: row.color,
                                }}
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-1">
                        <span
                          className={`truncate text-[11px] font-semibold ${
                            active ? 'text-[#196CFF]' : 'text-[#475467]'
                          }`}
                        >
                          {item.label}
                        </span>
                        {item.id === 'leaderboard' && (
                          <span className="shrink-0 text-[9px] font-semibold text-[#667085]">
                            {settings.showLeaderboard ? 'Each Q' : 'Final'}
                          </span>
                        )}
                        {item.id === 'reveal' && settings.hideResults && (
                          <span className="shrink-0 text-[9px] font-semibold text-[#667085]">
                            Hidden
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="mt-auto border-t border-[#E5E7EB] px-3.5 py-3">
              <p className="text-[10px] font-medium leading-snug text-[#667085]">
                Non-repeating pool · Fresh every session
              </p>
            </div>
          </aside>
        )}

        {/* CENTER PANE — INTERACTIVE 16:9 PRESENTATION STAGE */}
        <main className="flex flex-1 flex-col items-center justify-center bg-[#F1F2F6] p-4 sm:p-6 lg:overflow-y-auto lg:p-4">
          {error && (
            <div
              role="alert"
              className="mb-3 flex w-full max-w-[820px] items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FFF1F1] px-4 py-2.5 text-xs font-semibold text-[#B42318]"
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

          {/* Mobile / Preview Mode Slide Switcher */}
          <div
            className={`mb-3 grid w-full ${
              viewMode === 'preview' ? 'max-w-[960px]' : 'max-w-[820px] lg:hidden'
            } grid-cols-4 gap-1 rounded-xl border border-[#E5E7EB] bg-white p-1 shadow-sm`}
          >
            {SLIDE_ITEMS.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPreviewSlide(item.id)}
                className={`cursor-pointer rounded-lg py-1.5 text-[11px] font-bold transition-colors ${
                  previewSlide === item.id
                    ? 'bg-[#EEF4FF] text-[#196CFF]'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                {item.short}
              </button>
            ))}
          </div>

          {/* Live 16:9 Presentation Stage */}
          <div
            key={`${previewSlide}-${mode}-${settings.theme}-${viewMode}`}
            className={`stage-enter flex w-full ${
              viewMode === 'preview' ? 'max-w-[960px]' : 'max-w-[820px]'
            } flex-col overflow-hidden rounded-2xl border shadow-[0_20px_52px_-20px_rgba(16,24,40,0.22)] transition-[max-width] duration-300 sm:aspect-[16/9]`}
            style={{
              backgroundColor: activeTheme.bg,
              color: activeTheme.text,
              borderColor: activeTheme.border,
            }}
          >
            {/* Whisper-Quiet Join Strip */}
            <div
              className="flex shrink-0 items-center justify-center gap-2 border-b px-4 py-2 text-[11px]"
              style={{
                borderColor: activeTheme.border,
                backgroundColor: activeTheme.card,
                color: activeTheme.muted,
              }}
            >
              <span>Join at</span>
              <strong style={{ color: activeTheme.text }}>aayahplay.com</strong>
              <span aria-hidden="true">|</span>
              <span>use code</span>
              <strong className="tracking-wider tabular-nums" style={{ color: activeTheme.text }}>
                482 910
              </strong>
            </div>

            {/* Slide Stage Body */}
            <div className="flex flex-1 flex-col justify-between p-5 sm:p-7">
              {previewSlide === 'lobby' && (
                <div className="flex flex-1 flex-col items-center justify-center text-center">
                  <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-8">
                    <div>
                      <p
                        className="text-[11px] font-semibold tracking-wider uppercase"
                        style={{ color: activeTheme.muted }}
                      >
                        Go to aayahplay.com &amp; enter
                      </p>
                      <p
                        className="mt-1 text-4xl font-extrabold tracking-[0.06em] tabular-nums sm:text-5xl"
                        style={{ color: activeTheme.text }}
                      >
                        482 910
                      </p>
                    </div>
                    <div
                      className="flex h-20 w-20 items-center justify-center rounded-xl border p-2 shadow-sm"
                      style={{ backgroundColor: '#FFFFFF', borderColor: '#E5E7EB' }}
                      aria-hidden="true"
                    >
                      <div className="grid h-full w-full grid-cols-5 grid-rows-5 gap-0.5">
                        {[
                          1, 1, 1, 0, 1,
                          1, 0, 1, 1, 0,
                          1, 1, 1, 0, 1,
                          0, 1, 0, 1, 1,
                          1, 0, 1, 0, 1,
                        ].map((cell, i) => (
                          <span
                            key={i}
                            className="rounded-[1px]"
                            style={{ backgroundColor: cell ? '#101828' : 'transparent' }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-center gap-3">
                    {SAMPLE_LOBBY_DOTS.map((color, i) => (
                      <span
                        key={color}
                        className={`${
                          i % 2 === 0 ? 'menti-dance-a' : 'menti-dance-b'
                        } flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white shadow-md`}
                        style={
                          {
                            backgroundColor: color,
                            '--dance-dur': `${(3.4 + (i % 3) * 0.6).toFixed(1)}s`,
                            '--dance-delay': `-${(i * 0.45).toFixed(2)}s`,
                          } as React.CSSProperties
                        }
                      >
                        {['A', 'Y', 'B', 'Z', 'M'][i]}
                      </span>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold">
                    <span
                      className="rounded-full px-3 py-1 tabular-nums"
                      style={{ backgroundColor: activeTheme.surface, color: activeTheme.text }}
                    >
                      0 / {settings.maxPlayers} players
                    </span>
                    <span
                      className="rounded-full px-3 py-1"
                      style={{ backgroundColor: activeTheme.surface, color: activeTheme.text }}
                    >
                      {settings.teamMode ? `${settings.teamCount} Teams` : 'Solo play'}
                    </span>
                    <span
                      className="rounded-full px-3 py-1"
                      style={{ backgroundColor: activeTheme.surface, color: activeTheme.text }}
                    >
                      {settings.allowLateJoin ? 'Late join on' : 'Room locked'}
                    </span>
                  </div>
                </div>
              )}

              {previewSlide === 'question' && (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p
                        className="text-[10px] font-bold tracking-[0.14em] uppercase"
                        style={{ color: activeTheme.muted }}
                      >
                        Question 1 of {count} · {activeMode.label}
                      </p>
                      <h2
                        className="mt-1 text-base font-extrabold tracking-[-0.025em] sm:text-xl"
                        style={{ color: activeTheme.text }}
                      >
                        {activeSample.prompt}
                      </h2>
                    </div>

                    {/* Live Circular SVG Countdown Clock */}
                    <div
                      className="relative flex h-12 w-12 shrink-0 items-center justify-center sm:h-14 sm:w-14"
                      aria-hidden="true"
                    >
                      <svg className="h-full w-full -rotate-90" viewBox="0 0 64 64">
                        <circle
                          cx="32"
                          cy="32"
                          r="27"
                          strokeWidth="4.5"
                          fill={activeTheme.surface}
                          stroke={activeTheme.border}
                        />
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
                      <span
                        className="absolute text-sm font-extrabold tabular-nums sm:text-base"
                        style={{ color: activeTheme.text }}
                      >
                        {settings.seconds}
                      </span>
                    </div>
                  </div>

                  {/* Clue / Arabic / Audio Stage Center */}
                  <div className="my-3 flex flex-1 flex-col items-center justify-center text-center">
                    {activeSample.clues && activeSample.clues.length > 1 ? (
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        {activeSample.clues.map((ic, idx) => (
                          <span key={`${ic}-${idx}`} className="flex items-center gap-2.5">
                            <span
                              className="flex h-12 w-12 items-center justify-center rounded-xl text-[#3B66F5] shadow-sm transition-transform duration-200 hover:scale-105 sm:h-14 sm:w-14"
                              style={{ backgroundColor: activeTheme.surface }}
                            >
                              <FlatClueIcon clue={ic} className="h-6 w-6 sm:h-7 sm:w-7" />
                            </span>
                            {idx < activeSample.clues!.length - 1 && (
                              <span className="text-base font-extrabold text-[#3B66F5]">+</span>
                            )}
                          </span>
                        ))}
                      </div>
                    ) : activeSample.icon && !activeSample.arabic && !activeSample.translation && !activeSample.audioUrl ? (
                      <span
                        className="flex min-h-12 min-w-12 items-center justify-center rounded-xl px-3.5 text-[#3B66F5] shadow-sm"
                        style={{ backgroundColor: activeTheme.surface }}
                      >
                        <FlatClueIcon clue={activeSample.icon} className="h-7 w-7" />
                      </span>
                    ) : null}

                    {activeSample.arabic && (
                      <p
                        dir="rtl"
                        className="font-arabic mx-auto my-1 max-w-2xl text-2xl leading-[1.7] sm:text-3xl"
                        style={{ color: activeTheme.text }}
                      >
                        {activeSample.arabic}
                      </p>
                    )}

                    {activeSample.translation && (
                      <p
                        className="mx-auto mt-1 max-w-xl text-xs leading-relaxed font-medium sm:text-sm"
                        style={{ color: activeTheme.muted }}
                      >
                        {activeSample.translation}
                      </p>
                    )}

                    {activeSample.audioUrl && (
                      <div className="mx-auto mt-2 w-full max-w-xs rounded-xl border border-[#BFDBFE] bg-[#EEF4FF] p-2">
                        <audio
                          controls
                          preload="none"
                          src={activeSample.audioUrl}
                          className="h-8 w-full"
                        />
                      </div>
                    )}

                    {activeSample.hint && (
                      <span className="mt-2.5 inline-flex rounded-full bg-[#FEF3C7] px-3 py-0.5 text-[11px] font-bold text-[#92400E]">
                        Hint: <ArabicAwareText text={activeSample.hint} />
                      </span>
                    )}
                  </div>

                  {/* Interactive Clickable Answer Cards */}
                  {mode === 'type-answer' ? (
                    <div className="mx-auto w-full max-w-md space-y-1.5">
                      <div
                        className="flex items-center gap-2 rounded-xl border-2 border-[#3B66F5] px-3.5 py-2.5"
                        style={{ backgroundColor: activeTheme.card }}
                      >
                        <span
                          className="flex-1 text-left text-xs font-bold sm:text-sm"
                          style={{ color: activeTheme.text }}
                        >
                          Al-Ankabut
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewSlide('reveal')}
                          className="cursor-pointer rounded-lg bg-[#3B66F5] px-2.5 py-1 text-[11px] font-extrabold text-white transition-transform hover:bg-[#2E55DC] active:scale-95"
                        >
                          Lock Answer
                        </button>
                      </div>
                      <p
                        className="text-center text-[10px] font-medium"
                        style={{ color: activeTheme.muted }}
                      >
                        Spelling-flexible · accepts name, meaning, or number
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {activeSample.options.map((opt, idx) => {
                          const meta = OPTION_META[idx] ?? OPTION_META[0]
                          const isCorrect = activeSample.answer === idx
                          const isPicked = previewPicked === idx
                          const showOutcome = previewPicked !== null
                          const borderColor = showOutcome
                            ? isCorrect
                              ? '#00A88F'
                              : isPicked
                                ? '#E85D75'
                                : activeTheme.border
                            : isCorrect && !showOutcome
                              ? activeTheme.border
                              : activeTheme.border
                          return (
                            <button
                              key={`${meta.letter}-${opt}`}
                              type="button"
                              onClick={() => setPreviewPicked(idx)}
                              className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2.5 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] ${
                                showOutcome && !isCorrect && !isPicked ? 'opacity-55' : ''
                              }`}
                              style={{
                                backgroundColor: activeTheme.card,
                                borderColor,
                              }}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor:
                                      showOutcome && isCorrect ? '#00A88F' : meta.hex,
                                  }}
                                />
                                <span
                                  className="text-xs font-bold leading-snug sm:text-[13px]"
                                  style={{ color: activeTheme.text }}
                                >
                                  <ArabicAwareText text={opt} />
                                </span>
                              </div>
                              {showOutcome && isCorrect && (
                                <span className="menti-badge-pop inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#00A88F] text-white">
                                  <FlatCheckIcon className="h-2.5 w-2.5" />
                                </span>
                              )}
                            </button>
                          )
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        {previewPicked === null ? (
                          <span style={{ color: activeTheme.muted }}>
                            Tap an option above to try answering live
                          </span>
                        ) : (
                          <>
                            <span
                              className="menti-hero-rise font-bold"
                              style={{
                                color:
                                  previewPicked === activeSample.answer
                                    ? '#00A88F'
                                    : '#E85D75',
                              }}
                            >
                              {previewPicked === activeSample.answer
                                ? `Correct! +${settings.speedScoring ? '940' : '1,000'} pts`
                                : `Nice try — ${activeSample.options[activeSample.answer]} is right`}
                            </span>
                            <button
                              type="button"
                              onClick={() => setPreviewSlide('reveal')}
                              className="cursor-pointer font-bold text-[#196CFF] hover:underline"
                            >
                              See Answer Reveal →
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              {previewSlide === 'reveal' && (
                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <p
                      className="text-[10px] font-bold tracking-[0.14em] uppercase"
                      style={{ color: activeTheme.muted }}
                    >
                      Answer reveal · {activeMode.label}
                    </p>
                    <h2
                      className="mt-1 text-base font-extrabold tracking-[-0.025em] sm:text-xl"
                      style={{ color: activeTheme.text }}
                    >
                      {activeSample.prompt}
                    </h2>
                  </div>

                  {settings.hideResults ? (
                    <div
                      className="my-6 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center"
                      style={{
                        borderColor: activeTheme.border,
                        backgroundColor: activeTheme.surface,
                      }}
                    >
                      <p className="text-sm font-bold" style={{ color: activeTheme.text }}>
                        Results hidden until you reveal
                      </p>
                      <p className="mt-1 text-xs" style={{ color: activeTheme.muted }}>
                        Vote bars stay concealed so you can discuss the answer first.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-6 flex flex-1 items-end justify-center gap-2 px-1 sm:gap-8 sm:px-2">
                      {(mode === 'type-answer'
                        ? [activeSample.options[0]]
                        : activeSample.options
                      ).map((opt, idx) => {
                        const meta = OPTION_META[idx] ?? OPTION_META[0]
                        const isCorrect = idx === activeSample.answer
                        const baseVotes = SAMPLE_REVEAL_VOTES[idx] ?? 2
                        const votes = baseVotes + (previewPicked === idx ? 1 : 0)
                        const maxVotes = Math.max(
                          ...SAMPLE_REVEAL_VOTES.map(
                            (v, i) => v + (previewPicked === i ? 1 : 0)
                          )
                        )
                        const heightPct = Math.round((votes / maxVotes) * 100)
                        return (
                          <div
                            key={`${meta.letter}-${opt}`}
                            className="flex h-full max-w-[130px] flex-1 flex-col items-center justify-end"
                          >
                            <div className="mb-1.5 flex items-center gap-1">
                              {isCorrect && (
                                <span className="menti-badge-pop inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#00A88F] text-white">
                                  <FlatCheckIcon className="h-2.5 w-2.5" />
                                </span>
                              )}
                              <span
                                className="text-xs font-extrabold tabular-nums"
                                style={{ color: activeTheme.text }}
                              >
                                {votes}
                              </span>
                            </div>
                            <div className="flex h-32 w-full items-end sm:h-40">
                              <div
                                className="menti-bar-grow w-full rounded-t-lg"
                                style={
                                  {
                                    height: `${Math.max(16, heightPct)}%`,
                                    backgroundColor: isCorrect ? '#00A88F' : meta.hex,
                                    opacity: isCorrect ? 1 : 0.72,
                                    '--bar-delay': `${idx * 90}ms`,
                                  } as React.CSSProperties
                                }
                              />
                            </div>
                            <div
                              className="mt-2 w-full border-t pt-1.5 text-center"
                              style={{ borderColor: activeTheme.border }}
                            >
                              <span
                                className="block text-[11px] font-bold leading-snug break-words whitespace-normal"
                                style={{ color: activeTheme.text }}
                              >
                                <ArabicAwareText text={opt} />
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {previewSlide === 'leaderboard' && (
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p
                        className="text-[10px] font-bold tracking-[0.14em] uppercase"
                        style={{ color: activeTheme.muted }}
                      >
                        {settings.teamMode ? 'Team leaderboard' : 'Leaderboard'}
                      </p>
                      <h2
                        className="mt-1 text-base font-extrabold tracking-[-0.025em] sm:text-xl"
                        style={{ color: activeTheme.text }}
                      >
                        Top standings
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span
                        className="rounded-full px-2.5 py-1"
                        style={{ backgroundColor: activeTheme.surface, color: activeTheme.text }}
                      >
                        {settings.speedScoring ? 'Speed 500–1,000' : 'Fixed 1,000'}
                      </span>
                      <span
                        className="rounded-full px-2.5 py-1"
                        style={{ backgroundColor: activeTheme.surface, color: activeTheme.text }}
                      >
                        {settings.showLeaderboard
                          ? `After each Q · ${settings.leaderboardSeconds}s`
                          : 'Final podium only'}
                      </span>
                    </div>
                  </div>

                  <div className="my-auto space-y-3 pt-4">
                    {teamPreviewRows.map((row, idx) => (
                      <div key={row.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span style={{ color: activeTheme.text }}>
                            {idx + 1}. {row.name}
                          </span>
                          <span className="tabular-nums" style={{ color: activeTheme.muted }}>
                            {Math.round(row.pct * 38)} pts
                          </span>
                        </div>
                        <div
                          className="h-3.5 w-full overflow-hidden rounded-full"
                          style={{ backgroundColor: activeTheme.surface }}
                        >
                          <div
                            className="menti-hbar-grow h-full rounded-full"
                            style={
                              {
                                width: `${row.pct}%`,
                                backgroundColor: row.color,
                                '--bar-delay': `${idx * 80}ms`,
                              } as React.CSSProperties
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Subtle Bottom Stage Meta Bar */}
          <div
            className={`mt-3 flex w-full ${
              viewMode === 'preview' ? 'max-w-[960px]' : 'max-w-[820px]'
            } flex-wrap items-center justify-between gap-2 text-xs text-[#667085]`}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setViewMode('create')
                  setInspectorTab('edit')
                  setShowFormatPicker(true)
                }}
                className="cursor-pointer rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#101828] transition-colors hover:border-[#196CFF] hover:text-[#196CFF]"
              >
                {activeMode.label}
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('create')
                  setInspectorTab('edit')
                }}
                className="cursor-pointer rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#475467] transition-colors hover:border-[#196CFF] hover:text-[#196CFF]"
              >
                {activeCategory.label}
              </button>
            </div>
            <span className="text-[11px] font-medium tabular-nums">
              {count} questions · {settings.seconds}s ·{' '}
              {settings.autoAdvance ? 'Auto-advance' : 'Presenter pace'}
            </span>
          </div>
        </main>

        {/* RIGHT FLOATING INSPECTOR DRAWER */}
        {viewMode === 'create' && (
          <aside
            aria-label="Quiz slide editor"
            className="flex w-full shrink-0 flex-col border-t border-[#E5E7EB] bg-white lg:h-full lg:w-[356px] lg:rounded-2xl lg:border lg:shadow-[0_2px_12px_-4px_rgba(16,24,40,0.06)] xl:w-[380px]"
          >
            {/* Mobile / Tablet Underline Tab Bar */}
            <div className="grid grid-cols-3 border-b border-[#E5E7EB] lg:hidden">
              {([
                { id: 'edit', label: 'Edit' },
                { id: 'themes', label: 'Themes' },
                { id: 'interactivity', label: 'Interactivity' },
              ] as const).map(tab => {
                const active = inspectorTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setInspectorTab(tab.id)}
                    className={`border-b-2 py-3 text-xs font-bold transition-colors ${
                      active
                        ? 'border-[#196CFF] text-[#196CFF]'
                        : 'border-transparent text-[#475467]'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>

            {/* Inspector Header */}
            <div className="border-b border-[#E5E7EB] px-5 py-3.5">
              <h1 className="text-[15px] font-bold tracking-[-0.015em] text-[#101828]">
                {inspectorTab === 'edit'
                  ? 'Edit'
                  : inspectorTab === 'themes'
                    ? 'Themes'
                    : 'Interactivity'}
              </h1>
              <p className="mt-0.5 text-[11px] text-[#667085]">
                {inspectorTab === 'edit'
                  ? 'Quiz format, topic & quiz settings'
                  : inspectorTab === 'themes'
                    ? 'Live presentation appearance'
                    : 'Teams, match cap & live pace'}
              </p>
            </div>

            {/* Scrollable Inspector Body */}
            <div className="flex-1 lg:overflow-y-auto">
              {/* TAB 1: EDIT (Exact Mentimeter placement: Question setup + Quiz settings below) */}
              {inspectorTab === 'edit' && (
                <div>
                  {/* Quiz Format Selector */}
                  <div className="space-y-3 border-b border-[#E5E7EB] px-5 py-4">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold tracking-[0.04em] text-[#667085] uppercase">
                        Quiz format
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowFormatPicker(v => !v)}
                        className="cursor-pointer text-xs font-bold text-[#196CFF] hover:underline"
                      >
                        {showFormatPicker ? 'Hide' : 'Change'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowFormatPicker(v => !v)}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-3.5 py-2.5 text-left transition-colors hover:border-[#93C5FD]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                          style={{ backgroundColor: activeMode.tint, color: activeMode.accent }}
                        >
                          <FlatClueIcon clue={activeMode.icon} className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#101828]">
                            {activeMode.label}
                          </p>
                          <p className="truncate text-[11px] text-[#667085]">
                            {activeMode.hint}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold text-[#667085] transition-transform duration-150 ${
                          showFormatPicker ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      >
                        ▾
                      </span>
                    </button>

                    {showFormatPicker && (
                      <div className="menti-hero-rise grid grid-cols-2 gap-1.5 pt-1">
                        {MODE_TILES.map(tile => {
                          const selected = mode === tile.mode
                          return (
                            <button
                              key={tile.mode}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => selectMode(tile.mode)}
                              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                                selected
                                  ? 'border-[#196CFF] bg-[#EEF4FF]'
                                  : 'border-[#E5E7EB] bg-white hover:bg-[#FAF9F6]'
                              }`}
                            >
                              <span
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                                style={{ backgroundColor: tile.tint, color: tile.accent }}
                              >
                                <FlatClueIcon clue={tile.icon} className="h-3.5 w-3.5" />
                              </span>
                              <span className="truncate text-[11px] font-bold text-[#101828]">
                                {tile.label}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    )}

                    {/* Topic & Scope Pills */}
                    <div className="pt-1">
                      <p className="mb-2 text-[11px] font-bold tracking-[0.04em] text-[#667085] uppercase">
                        Topic &amp; scope
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {categoryList.map(cat => {
                          const selected = category === cat.value
                          return (
                            <button
                              key={cat.value}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => setCategory(cat.value)}
                              className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-bold transition-all active:scale-95 ${
                                selected
                                  ? 'border-[#196CFF] bg-[#196CFF] text-white shadow-sm'
                                  : 'border-[#E5E7EB] bg-white text-[#475467] hover:border-[#93C5FD] hover:text-[#101828]'
                              }`}
                            >
                              {cat.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Quiz Settings (Exact Mentimeter placement inside Edit panel) */}
                  <div className="space-y-4 px-5 py-4">
                    <p className="text-[11px] font-bold tracking-[0.04em] text-[#667085] uppercase">
                      Quiz settings
                    </p>

                    {renderTimerSlider()}

                    <MentimeterSwitch
                      checked={settings.speedScoring}
                      onChange={next => setSettings(prev => ({ ...prev, speedScoring: next }))}
                      label="Faster answers get more points"
                      description={
                        settings.speedScoring
                          ? 'Award 500–1,000 pts by speed'
                          : 'Fixed 1,000 pts per correct answer'
                      }
                    />

                    {renderLeaderboardControl()}

                    <div className="border-t border-[#E5E7EB] pt-4">{renderCountControl()}</div>
                  </div>
                </div>
              )}

              {/* TAB 2: THEMES */}
              {inspectorTab === 'themes' && (
                <div className="px-5 py-4">
                  <p className="mb-3 text-[11px] font-bold tracking-[0.04em] text-[#667085] uppercase">
                    Presentation theme
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {PRESENTER_THEMES.map(t => {
                      const selected = settings.theme === t.id
                      return (
                        <button
                          key={t.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setSettings(prev => ({ ...prev, theme: t.id }))}
                          className={`cursor-pointer overflow-hidden rounded-xl border text-left transition-all duration-150 hover:-translate-y-0.5 ${
                            selected
                              ? 'border-[#196CFF] ring-2 ring-[#196CFF]/25'
                              : 'border-[#E5E7EB] hover:border-[#93C5FD]'
                          }`}
                        >
                          <div
                            className="relative aspect-[16/10] w-full p-2.5"
                            style={{ backgroundColor: t.bg }}
                          >
                            {selected && (
                              <span className="menti-badge-pop absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#196CFF] text-white">
                                <FlatCheckIcon className="h-2.5 w-2.5" />
                              </span>
                            )}
                            <div
                              className="flex h-full flex-col justify-between rounded-md border p-2"
                              style={{ backgroundColor: t.card, borderColor: t.border }}
                            >
                              <span
                                className="h-1.5 w-12 rounded-full opacity-75"
                                style={{ backgroundColor: t.text }}
                              />
                              <div className="flex h-6 items-end gap-1">
                                <span className="h-full w-2.5 rounded-t-[2px] bg-[#3B66F5]" />
                                <span className="h-3/4 w-2.5 rounded-t-[2px] bg-[#E85D75]" />
                                <span className="h-1/2 w-2.5 rounded-t-[2px] bg-[#00A88F]" />
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center justify-between bg-white px-2.5 py-2">
                            <span className="text-xs font-bold text-[#101828]">{t.label}</span>
                            <span
                              className="h-3 w-3 rounded-full border border-[#E5E7EB]"
                              style={{ backgroundColor: t.swatch }}
                            />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: INTERACTIVITY */}
              {inspectorTab === 'interactivity' && (
                <div className="space-y-4 px-5 py-4">
                  <p className="text-[11px] font-bold tracking-[0.04em] text-[#667085] uppercase">
                    Audience &amp; teams
                  </p>

                  {renderMatchFormatControl()}
                  {renderTeamControl()}

                  <div className="space-y-4 border-t border-[#E5E7EB] pt-4">
                    <p className="text-[11px] font-bold tracking-[0.04em] text-[#667085] uppercase">
                      Live pacing
                    </p>

                    <MentimeterSwitch
                      checked={settings.allowLateJoin}
                      onChange={next => setSettings(prev => ({ ...prev, allowLateJoin: next }))}
                      label="Allow late join"
                      description="Participants can join mid-session"
                    />

                    <MentimeterSwitch
                      checked={settings.autoAdvance}
                      onChange={next => setSettings(prev => ({ ...prev, autoAdvance: next }))}
                      label="Auto-advance slides"
                      description={
                        settings.autoAdvance
                          ? 'Move automatically after reveal'
                          : 'Presenter-paced manual control'
                      }
                    />

                    <MentimeterSwitch
                      checked={settings.hideResults}
                      onChange={next => setSettings(prev => ({ ...prev, hideResults: next }))}
                      label="Hide results until reveal"
                      description="Keep vote bars hidden during reveal"
                    />
                  </div>

                  <div className="border-t border-[#E5E7EB] pt-4">
                    <button
                      type="button"
                      onClick={() => setSettingsModalOpen(true)}
                      className="cursor-pointer text-xs font-bold text-[#196CFF] hover:underline"
                    >
                      Open full Presentation Settings →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Sticky Launch Footer */}
            <div className="border-t border-[#E5E7EB] bg-white p-4 lg:hidden">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openScheduleModal}
                  disabled={launching}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#D0D5DD] bg-white px-4 py-3 text-sm font-bold text-[#101828] transition-colors hover:border-[#196CFF] hover:text-[#196CFF] active:scale-[0.98] disabled:opacity-60"
                >
                  <CalendarIcon className="h-4 w-4" />
                  <span>Schedule</span>
                </button>
                <button
                  type="button"
                  onClick={() => void startGame()}
                  disabled={launching}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#196CFF] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#155EEF] active:scale-[0.98] disabled:opacity-60"
                >
                  <PlayTriangleIcon className="h-3.5 w-3.5" />
                  <span>{launching ? 'Starting Room…' : 'Present Live Quiz'}</span>
                </button>
              </div>
            </div>
          </aside>
        )}

        {/* FAR-RIGHT VERTICAL ICON RAIL (Desktop) */}
        {viewMode === 'create' && (
          <nav
            aria-label="Studio inspector tabs"
            className="hidden shrink-0 flex-col items-center gap-1 bg-white px-1.5 py-3 lg:flex lg:w-[76px] lg:rounded-2xl lg:border lg:border-[#E5E7EB] lg:shadow-[0_2px_12px_-4px_rgba(16,24,40,0.06)]"
          >
            {([
              { id: 'edit', label: 'Edit', Icon: EditSlidersIcon },
              { id: 'themes', label: 'Themes', Icon: ThemesIcon },
              { id: 'interactivity', label: 'Audience', Icon: InteractivityIcon },
            ] as const).map(({ id, label, Icon }) => {
              const active = inspectorTab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setInspectorTab(id)}
                  aria-pressed={active}
                  className={`flex w-full cursor-pointer flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-[11px] transition-all active:scale-95 ${
                    active
                      ? 'bg-[#EEF4FF] font-bold text-[#196CFF]'
                      : 'font-medium text-[#475467] hover:bg-[#F1F2F6] hover:text-[#101828]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                  <span>{label}</span>
                </button>
              )
            })}
          </nav>
        )}
      </div>

      {/* ==================== TOP-LEFT GEAR: PRESENTATION SETTINGS MODAL ==================== */}
      {settingsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="presentation-settings-title"
          className="menti-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/45 p-4 backdrop-blur-[2px]"
          onClick={e => {
            if (e.target === e.currentTarget) setSettingsModalOpen(false)
          }}
        >
          <div className="menti-modal-in flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3.5 sm:px-6 sm:py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF4FF] text-[#196CFF]">
                  <GearIcon className="h-4 w-4" />
                </span>
                <div>
                  <h2
                    id="presentation-settings-title"
                    className="text-base font-extrabold tracking-[-0.02em] text-[#101828]"
                  >
                    Presentation settings
                  </h2>
                  <p className="text-[11px] text-[#667085]">
                    Configure how your live quiz session runs
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                aria-label="Close presentation settings"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-lg text-[#667085] transition-colors hover:bg-[#F1F2F6] hover:text-[#101828]"
              >
                ×
              </button>
            </div>

            {/* Modal 2-Pane Body */}
            <div className="flex flex-1 flex-col overflow-y-auto sm:flex-row">
              {/* Category Sidebar */}
              <div className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-[#E5E7EB] bg-[#FAF9F6] p-2.5 sm:w-48 sm:flex-col sm:border-r sm:border-b-0 sm:p-3">
                {([
                  { id: 'pace', label: 'Pace & Flow' },
                  { id: 'audience', label: 'Audience & Teams' },
                  { id: 'quiz', label: 'Quiz Rules' },
                ] as const).map(cat => {
                  const active = settingsModalTab === cat.id
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSettingsModalTab(cat.id)}
                      className={`shrink-0 cursor-pointer rounded-lg px-3 py-2 text-left text-xs font-bold whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#EEF4FF] text-[#196CFF]'
                          : 'text-[#475467] hover:bg-[#F1F2F6] hover:text-[#101828]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  )
                })}
              </div>

              {/* Category Pane */}
              <div className="flex-1 space-y-5 p-4 sm:p-6">
                {settingsModalTab === 'pace' && (
                  <>
                    <MentimeterSwitch
                      checked={settings.autoAdvance}
                      onChange={next => setSettings(prev => ({ ...prev, autoAdvance: next }))}
                      label="Auto-advance slides"
                      description={
                        settings.autoAdvance
                          ? 'Automatically moves from Reveal → Leaderboard → Next Q'
                          : 'Presenter controls every slide manually'
                      }
                    />
                    <MentimeterSwitch
                      checked={settings.hideResults}
                      onChange={next => setSettings(prev => ({ ...prev, hideResults: next }))}
                      label="Hide results until reveal"
                      description="Keep audience vote bars hidden while discussing the answer"
                    />
                    <MentimeterSwitch
                      checked={settings.allowLateJoin}
                      onChange={next => setSettings(prev => ({ ...prev, allowLateJoin: next }))}
                      label="Allow late join"
                      description="Let participants join after the quiz has started"
                    />
                  </>
                )}

                {settingsModalTab === 'audience' && (
                  <>
                    {renderMatchFormatControl()}
                    <div className="border-t border-[#E5E7EB] pt-4">{renderTeamControl()}</div>
                  </>
                )}

                {settingsModalTab === 'quiz' && (
                  <>
                    {renderTimerSlider()}
                    <div className="border-t border-[#E5E7EB] pt-4">{renderCountControl()}</div>
                    <div className="space-y-4 border-t border-[#E5E7EB] pt-4">
                      <MentimeterSwitch
                        checked={settings.speedScoring}
                        onChange={next => setSettings(prev => ({ ...prev, speedScoring: next }))}
                        label="Faster answers get more points"
                        description={
                          settings.speedScoring
                            ? 'Award 500–1,000 pts based on response speed'
                            : 'Fixed 1,000 pts for every correct answer'
                        }
                      />
                      {renderLeaderboardControl()}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] bg-[#FAF9F6] px-4 py-3 sm:px-6 sm:py-3.5">
              <span className="text-[11px] font-semibold text-[#667085] tabular-nums">
                {count} Q · {settings.seconds}s ·{' '}
                {settings.teamMode ? `${settings.teamCount} Teams` : 'Solo'} ·{' '}
                {settings.autoAdvance ? 'Auto-advance' : 'Presenter pace'}
              </span>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                className="cursor-pointer rounded-full bg-[#196CFF] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#155EEF] active:scale-[0.98]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SCHEDULE QUIZ MODAL ==================== */}
      {scheduleModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="schedule-quiz-title"
          className="menti-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/45 p-4 backdrop-blur-[2px]"
          onClick={e => {
            if (e.target === e.currentTarget) setScheduleModalOpen(false)
          }}
        >
          <form
            onSubmit={handleConfirmSchedule}
            className="menti-modal-in flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3.5 sm:px-6 sm:py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF4FF] text-[#196CFF]">
                  <CalendarIcon className="h-4 w-4" />
                </span>
                <div>
                  <h2
                    id="schedule-quiz-title"
                    className="text-base font-extrabold tracking-[-0.02em] text-[#101828]"
                  >
                    Schedule quiz
                  </h2>
                  <p className="text-[11px] text-[#667085]">
                    Get your room code, link, and QR code now
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                aria-label="Close schedule modal"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-lg text-[#667085] transition-colors hover:bg-[#F1F2F6] hover:text-[#101828]"
              >
                ×
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              <div>
                <p className="mb-2 text-[11px] font-bold tracking-[0.04em] text-[#667085] uppercase">
                  Quick pick
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const inOneHour = new Date(Date.now() + 60 * 60 * 1000)
                      inOneHour.setSeconds(0, 0)
                      applySchedulePreset(inOneHour)
                    }}
                    className="cursor-pointer rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-1.5 text-[11px] font-bold text-[#101828] transition-colors hover:border-[#196CFF] hover:text-[#196CFF]"
                  >
                    In 1 hour
                  </button>
                  {showTonightPreset && (
                    <button
                      type="button"
                      onClick={() => applySchedulePreset(tonightPreset)}
                      className="cursor-pointer rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-1.5 text-[11px] font-bold text-[#101828] transition-colors hover:border-[#196CFF] hover:text-[#196CFF]"
                    >
                      Tonight 8:30 PM
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => applySchedulePreset(tomorrowPreset)}
                    className="cursor-pointer rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-1.5 text-[11px] font-bold text-[#101828] transition-colors hover:border-[#196CFF] hover:text-[#196CFF]"
                  >
                    Tomorrow 8:30 PM
                  </button>
                  <button
                    type="button"
                    onClick={() => applySchedulePreset(saturdayPreset)}
                    className="cursor-pointer rounded-full border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-1.5 text-[11px] font-bold text-[#101828] transition-colors hover:border-[#196CFF] hover:text-[#196CFF]"
                  >
                    This Saturday 8:30 PM
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="schedule-quiz-name"
                  className="mb-1.5 block text-[11px] font-bold tracking-[0.04em] text-[#667085] uppercase"
                >
                  Quiz title
                </label>
                <input
                  id="schedule-quiz-name"
                  type="text"
                  maxLength={60}
                  value={customTitle}
                  onChange={e => setCustomTitle(e.target.value)}
                  placeholder={defaultTitle}
                  className="w-full rounded-xl border border-[#D0D5DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm font-bold text-[#101828] placeholder:font-medium placeholder:text-[#667085] focus:border-[#196CFF] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="schedule-date"
                    className="mb-1.5 block text-[11px] font-bold tracking-[0.04em] text-[#667085] uppercase"
                  >
                    Start date
                  </label>
                  <input
                    id="schedule-date"
                    type="date"
                    required
                    min={todayLocal}
                    max={maxDateLocal}
                    value={scheduleDate}
                    onChange={e => {
                      setScheduleDate(e.target.value)
                      if (scheduleError) setScheduleError(null)
                    }}
                    className="w-full rounded-xl border border-[#D0D5DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm font-bold text-[#101828] focus:border-[#196CFF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="schedule-time"
                    className="mb-1.5 block text-[11px] font-bold tracking-[0.04em] text-[#667085] uppercase"
                  >
                    Start time
                  </label>
                  <input
                    id="schedule-time"
                    type="time"
                    required
                    value={scheduleTime}
                    onChange={e => {
                      setScheduleTime(e.target.value)
                      if (scheduleError) setScheduleError(null)
                    }}
                    className="w-full rounded-xl border border-[#D0D5DD] bg-[#FAF9F6] px-3.5 py-2.5 text-sm font-bold text-[#101828] focus:border-[#196CFF] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#BFDBFE] bg-[#EEF4FF] px-4 py-3 text-xs text-[#1E3A8A]">
                <p className="font-extrabold text-[#101828]">
                  {schedulePreviewMs
                    ? formatScheduledDateTime(schedulePreviewMs)
                    : 'Choose a date and time'}
                  {localTimeZone ? (
                    <span className="ml-1.5 font-medium text-[#475467]">
                      ({localTimeZone})
                    </span>
                  ) : null}
                </p>
                <p className="mt-1 leading-relaxed text-[#344054]">
                  Waiting room unlocks automatically 15 minutes before start. You can also open it early anytime.
                </p>
              </div>

              {scheduleError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FECACA] bg-[#FFF1F1] px-3.5 py-2.5 text-xs font-semibold text-[#B42318]"
                >
                  {scheduleError}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] bg-[#FAF9F6] px-4 py-3 sm:px-6 sm:py-3.5">
              <span className="text-[11px] font-semibold text-[#667085] tabular-nums">
                {count} Q · {settings.seconds}s · {activeCategory.label}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScheduleModalOpen(false)}
                  className="cursor-pointer rounded-full border border-[#D0D5DD] bg-white px-4 py-2 text-xs font-bold text-[#344054] transition-colors hover:bg-[#F1F2F6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={launching}
                  className="cursor-pointer rounded-full bg-[#196CFF] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#155EEF] active:scale-[0.98] disabled:opacity-60"
                >
                  {launching ? 'Scheduling…' : 'Schedule Quiz →'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
