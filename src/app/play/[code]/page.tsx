'use client'

import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { ArabicAwareText } from '@/components/ArabicAwareText'
import { AvatarId, AvatarPicker, PlayerAvatar, getRandomAvatar } from '@/components/Avatars'
import { BrandLoader } from '@/components/BrandLoader'
import {
  FLAT_REACTIONS,
  FlatCheckIcon,
  FlatClueIcon,
  FlatFullscreenIcon,
  FlatQrIcon,
  FlatReactionIcon,
  FlatSoundIcon,
  FlatUsersIcon,
} from '@/components/FlatIcons'
import { Footer } from '@/components/Footer'
import { LobbyModeOption, LobbyModeSelect } from '@/components/LobbyModeSelect'
import {
  LeaderboardEntry,
  MentimeterLeaderboard,
  TeamLeaderboardEntry,
} from '@/components/MentimeterLeaderboard'
import {
  MentimeterWinners,
  MissedQuestionItem,
  RoomStats,
} from '@/components/MentimeterWinners'
import { MentimeterSwitch } from '@/components/MentimeterSwitch'
import { Navbar } from '@/components/Navbar'
import { ChatMessage, RoomChat } from '@/components/RoomChat'
import { trackEvent } from '@/lib/analytics/client'
import {
  downloadQuizIcs,
  formatScheduledDateTime,
  formatShortTime,
  getCountdownParts,
} from '@/lib/game/calendar'
import { readRecentQuestionKeys, recordRecentQuestionKeys } from '@/lib/game/history'
import {
  RoomSession,
  TEAMS,
  TeamId,
  clearSession,
  formatRoomCode,
  getActiveTeams,
  readSession,
  writeSession,
} from '@/lib/game/session'
import {
  GeneratorCategory,
  GeneratorMode,
  QUIZ_TYPE_LABELS,
  QuizType,
  SURAHS,
  normalizeTypedAnswer,
} from '@/lib/game/surahs'
import {
  playFanfare,
  playLockIn,
  playReveal,
  playTick,
  readSoundPref,
  writeSoundPref,
} from '@/lib/game/sound'
import { PRESENTER_THEMES, PresenterThemeId, getTheme } from '@/lib/game/themes'

type Phase = 'lobby' | 'countdown' | 'question' | 'reveal' | 'leaderboard' | 'finished'

type RoomSettings = {
  seconds: 10 | 15 | 20 | 30
  speedScoring: boolean
  showLeaderboard: boolean
  teamMode: boolean
  teamCount?: number
  maxPlayers?: number
  allowLateJoin: boolean
  theme?: PresenterThemeId
  hideResults?: boolean
  autoAdvance?: boolean
  leaderboardSeconds?: 10 | 15
}

type ReactionItem = {
  id: string
  emoji: string
  at: number
}

type RsvpEntry = {
  id: string
  name: string
  avatar: string
  team: TeamId | null
  at: number
}

type GameState = {
  title?: string
  q: number
  phase: Phase
  total: number
  scheduledFor?: number | null
  lobbyOpensAt?: number | null
  lobbyLocked?: boolean
  lobbyOpenEarly?: boolean
  rsvpCount?: number
  rsvps?: RsvpEntry[]
  left: number
  countdownLeft?: number
  roundSeconds?: number
  extraSeconds?: number
  graceActive?: boolean
  autoNextIn?: number | null
  answered: number
  settings: RoomSettings
  reactions: ReactionItem[]
  chat?: ChatMessage[]
  closed?: boolean
  nextAudioUrl?: string | null
  question: {
    type?: QuizType | null
    clue: string
    clues?: string[] | null
    prompt?: string
    arabic?: string | null
    translation?: string | null
    hint?: string | null
    audioUrl?: string | null
    options: string[]
    answer: number | null
    counts: number[] | null
    context?: string | null
    hostAnswer?: string
    hostContext?: string | null
  } | null
  myRound: { choice: number | null; points: number; correct: boolean } | null
  kicked?: boolean
  inactiveRemoved?: boolean
  fastestId?: string | null
  board: LeaderboardEntry[]
  teamBoard?: TeamLeaderboardEntry[]
  roomStats?: RoomStats | null
  missedQuestions?: MissedQuestionItem[] | null
}

const OPTION_STYLES = [
  { letter: 'A', badge: 'bg-[#3B66F5] text-white', bar: 'bg-[#3B66F5]', hex: '#3B66F5' },
  { letter: 'B', badge: 'bg-[#E85D75] text-white', bar: 'bg-[#E85D75]', hex: '#E85D75' },
  { letter: 'C', badge: 'bg-[#00A88F] text-white', bar: 'bg-[#00A88F]', hex: '#00A88F' },
  { letter: 'D', badge: 'bg-[#F4A62A] text-[#101828]', bar: 'bg-[#F4A62A]', hex: '#F4A62A' },
]

const LOBBY_MODES: LobbyModeOption[] = [
  { value: 'mixed', label: 'Mixed (All 14 Formats)', group: 'All' },
  { value: 'multi-icon', label: 'Multi-Icon Combo', group: 'Quran' },
  { value: 'ayah-clue', label: 'Ayah & Meaning', group: 'Quran' },
  { value: 'audio-guess', label: 'Audio Recitation', group: 'Quran' },
  { value: 'fill-blank', label: 'Fill in the Blank', group: 'Quran' },
  { value: 'next-ayah', label: 'Next Ayah', group: 'Quran' },
  { value: 'makki-madani', label: 'Makki vs Madani', group: 'Quran' },
  { value: 'prophet-story', label: 'Prophet Story', group: 'Quran' },
  { value: 'order-number', label: 'Surah Order', group: 'Quran' },
  { value: 'odd-one-out', label: 'Odd One Out', group: 'Quran' },
  { value: 'verse-count', label: 'Count & Meaning', group: 'Quran' },
  { value: 'type-answer', label: 'Type Answer', group: 'Quran' },
  { value: 'hadith', label: 'Hadith & Evidence', group: 'Islamic' },
  { value: 'sahabah', label: 'Sahabah Studies', group: 'Islamic' },
  { value: 'general', label: 'General Quiz', group: 'General' },
]

function getLobbyCategories(mode: GeneratorMode): { value: GeneratorCategory; label: string }[] {
  if (mode === 'mixed') {
    return [
      { value: 'all-mixed', label: 'All Topics Mixed' },
      { value: 'all', label: 'Quran Only (114)' },
      { value: 'juz-amma', label: 'Juz Amma (Juz 30)' },
      { value: 'islamic-studies', label: 'Hadith & Sahabah' },
      { value: 'ramadan-fiqh', label: 'Ramadan & Fiqh' },
      { value: 'general-all', label: 'Math, Eng & 2026' },
      { value: 'animals', label: 'Animals' },
      { value: 'nature', label: 'Nature' },
      { value: 'prophets', label: 'Prophets' },
      { value: 'makki', label: 'Makki' },
      { value: 'madani', label: 'Madani' },
    ]
  }
  if (mode === 'hadith') {
    return [
      { value: 'hadith-all', label: 'All Sahih Hadith' },
      { value: 'hadith-character', label: 'Character & Manners' },
      { value: 'hadith-worship', label: 'Faith & Worship' },
      { value: 'ramadan-fiqh', label: 'Ramadan & Fiqh' },
    ]
  }
  if (mode === 'sahabah') {
    return [
      { value: 'sahabah-all', label: 'All Companions' },
      { value: 'sahabah-caliphs', label: 'Rightly Guided Caliphs' },
      { value: 'sahabah-heroes', label: 'Scholars & Pioneers' },
    ]
  }
  if (mode === 'general') {
    return [
      { value: 'general-all', label: 'All General Topics' },
      { value: 'general-math', label: 'Simple Math' },
      { value: 'general-english', label: 'English' },
      { value: 'general-affairs', label: 'Current Affairs (2026)' },
    ]
  }
  return [
    { value: 'all', label: 'All 114 Surahs' },
    { value: 'juz-amma', label: 'Juz Amma (Juz 30)' },
    { value: 'animals', label: 'Animals' },
    { value: 'nature', label: 'Nature' },
    { value: 'prophets', label: 'Prophets' },
    { value: 'makki', label: 'Makki' },
    { value: 'madani', label: 'Madani' },
  ]
}

const DANCE_CLASSES = ['menti-dance-a', 'menti-dance-b']

function getDanceSpot(idx: number, total: number): { left: string; top: string } {
  if (total <= 1) return { left: '50%', top: '48%' }
  const angle = (idx / total) * Math.PI * 2 - Math.PI / 2 + (idx % 2 === 0 ? 0.14 : -0.1)
  const rx = total <= 4 ? 26 : 36
  const ry = total <= 4 ? 22 : 31
  const jitterX = ((idx * 17) % 9) - 4
  const jitterY = ((idx * 23) % 7) - 3
  return {
    left: `${Math.max(12, Math.min(88, 50 + Math.cos(angle) * rx + jitterX))}%`,
    top: `${Math.max(18, Math.min(82, 50 + Math.sin(angle) * ry + jitterY))}%`,
  }
}

function PlayRoomInner() {
  const { code } = useParams<{ code: string }>()
  const rawCode = String(code ?? '').replace(/\D/g, '').slice(0, 6)
  const router = useRouter()
  const searchParams = useSearchParams()
  const remoteParam = searchParams.get('remote')?.trim() || ''
  const hostParam = searchParams.get('host')?.trim() || ''

  const [session, setSession] = useState<RoomSession | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [s, setS] = useState<GameState | null>(null)
  const [rendered, setRendered] = useState<GameState | null>(null)
  const [exiting, setExiting] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [roomClosed, setRoomClosed] = useState(false)
  const [lobbyCountDraft, setLobbyCountDraft] = useState('')
  const [lobbyUpdatingQ, setLobbyUpdatingQ] = useState(false)
  const [lobbyMode, setLobbyMode] = useState<GeneratorMode>('mixed')
  const [lobbyCategory, setLobbyCategory] = useState<GeneratorCategory>('all-mixed')
  const [lobbySettingsTab, setLobbySettingsTab] = useState<'settings' | 'content' | 'themes'>('settings')
  const [showHostJoin, setShowHostJoin] = useState(false)
  const [hostJoinName, setHostJoinName] = useState('')
  const [hostJoinAvatar, setHostJoinAvatar] = useState<AvatarId>('crescent')
  const [hostJoinTeam, setHostJoinTeam] = useState<TeamId | ''>('')
  const [hostJoinBusy, setHostJoinBusy] = useState(false)

  const [joinName, setJoinName] = useState('')
  const [joinAvatar, setJoinAvatar] = useState<AvatarId>('crescent')
  const [joinTeam, setJoinTeam] = useState<TeamId | ''>('')
  const [typedInput, setTypedInput] = useState('')
  const [showPersonalAudio, setShowPersonalAudio] = useState(false)
  const [audioStatus, setAudioStatus] = useState<'loading' | 'ready' | 'playing' | 'error'>('loading')
  const audioElRef = useRef<HTMLAudioElement | null>(null)
  const preloadedAudioRef = useRef<Map<string, HTMLAudioElement>>(new Map())

  const [qr, setQr] = useState('')
  const [remoteQr, setRemoteQr] = useState('')
  const [origin, setOrigin] = useState('')
  const [picked, setPicked] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const [isReconnecting, setIsReconnecting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState<'link' | 'code' | 'remote' | 'hostLink' | null>(null)
  const [nowTick, setNowTick] = useState(() => Date.now())
  const unlockFetchedRef = useRef(false)
  const extendedExpiryForRef = useRef<string>('')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [siteDark, setSiteDark] = useState(false)
  const [soundOn, setSoundOn] = useState(true)

  useEffect(() => {
    if (typeof document === 'undefined') return
    const sync = () => setSiteDark(document.documentElement.classList.contains('dark'))
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
    return () => observer.disconnect()
  }, [])
  const [showQrModal, setShowQrModal] = useState(false)
  const [showRemoteModal, setShowRemoteModal] = useState(false)
  const [barsReady, setBarsReady] = useState(false)
  const [autoPaused, setAutoPaused] = useState(false)
  const [autoCountdown, setAutoCountdown] = useState<number | null>(null)
  const lastAutoKeyRef = useRef<string>('')

  const activeStageKeyRef = useRef<string>('')
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastTickRef = useRef<number>(-1)
  const lastChimeKeyRef = useRef<string>('')
  const testAudioRef = useRef<HTMLAudioElement | null>(null)
  const lastActivityRef = useRef<number>(Date.now())
  const leftExplicitlyRef = useRef<boolean>(false)
  const mountedAtRef = useRef<number>(Date.now())
  const latestSessionRef = useRef<RoomSession | null>(null)
  const latestPhaseRef = useRef<Phase | undefined>(undefined)
  const [testingAudio, setTestingAudio] = useState(false)

  useEffect(() => {
    latestSessionRef.current = session
  }, [session])

  useEffect(() => {
    latestPhaseRef.current = s?.phase
  }, [s?.phase])

  const sendLeaveBeacon = useCallback((code: string, playerId: string) => {
    if (!code || !playerId) return
    const payload = JSON.stringify({ action: 'leave', code, id: playerId })
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'application/json' })
        if (navigator.sendBeacon('/api/game', blob)) return
      }
    } catch {
      // Fallback to keepalive fetch
    }
    try {
      void fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      })
    } catch {
      // Ignore network errors during unload
    }
  }, [])

  const toggleTestAudio = () => {
    try {
      if (!testAudioRef.current) {
        testAudioRef.current = new Audio(
          'https://cdn.islamic.network/quran/audio/64/ar.alafasy/1.mp3'
        )
        testAudioRef.current.onended = () => setTestingAudio(false)
      }
      if (testingAudio) {
        testAudioRef.current.pause()
        testAudioRef.current.currentTime = 0
        setTestingAudio(false)
      } else {
        void testAudioRef.current.play().then(() => setTestingAudio(true)).catch(() => {
          setErr('Could not play test audio. Check speaker or browser autoplay settings.')
        })
      }
    } catch {
      setErr('Audio playback is unavailable in this browser.')
    }
  }

  const [isRemoteMode, setIsRemoteMode] = useState(Boolean(remoteParam))

  useEffect(() => {
    setOrigin(window.location.origin)
    setJoinAvatar(getRandomAvatar())
    setSoundOn(readSoundPref())
    if (rawCode) {
      if (remoteParam) {
        const nextSession: RoomSession = { host: remoteParam }
        writeSession(rawCode, nextSession)
        setSession(nextSession)
        setIsRemoteMode(true)
        try {
          window.history.replaceState({}, '', `/play/${rawCode}`)
        } catch {
          // ignore history errors in restricted contexts
        }
      } else if (hostParam) {
        const nextSession: RoomSession = {
          host: hostParam,
          expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
        }
        writeSession(rawCode, nextSession)
        setSession(nextSession)
        try {
          window.history.replaceState({}, '', `/play/${rawCode}`)
        } catch {
          // ignore history errors in restricted contexts
        }
      } else {
        const saved = readSession(rawCode)
        if (saved) {
          setSession(saved)
          if (saved.rsvpId && !saved.id && !saved.host) {
            if (saved.name) setJoinName(saved.name)
            if (saved.avatar) setJoinAvatar(saved.avatar as AvatarId)
            if (saved.team) setJoinTeam(saved.team)
          }
        }
      }
    }
    setHydrated(true)
  }, [rawCode, remoteParam, hostParam])

  const toggleSound = useCallback(() => {
    setSoundOn(prev => {
      const next = !prev
      writeSoundPref(next)
      return next
    })
  }, [])

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Fullscreen unavailable in some embedded contexts
    }
  }, [])

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  useEffect(() => {
    if (!session?.host || !rawCode) return
    let alive = true
    const joinUrl = `${window.location.origin}/join?code=${rawCode}`
    const remoteUrl = `${window.location.origin}/play/${rawCode}?remote=${encodeURIComponent(session.host)}`
    QRCode.toDataURL(joinUrl, {
      width: 440,
      margin: 1,
      color: { dark: '#101828', light: '#FFFFFF' },
    })
      .then(url => {
        if (alive) setQr(url)
      })
      .catch(() => {})
    QRCode.toDataURL(remoteUrl, {
      width: 400,
      margin: 1,
      color: { dark: '#101828', light: '#FFFFFF' },
    })
      .then(url => {
        if (alive) setRemoteQr(url)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [session?.host, rawCode])

  const fetchState = useCallback(async () => {
    if (!rawCode) return
    const query = new URLSearchParams({ code: rawCode })
    if (session?.id) {
      query.set('playerId', session.id)
      const isActive =
        typeof document !== 'undefined' &&
        !document.hidden &&
        Date.now() - lastActivityRef.current < 30_000
      query.set('active', isActive ? '1' : '0')
    }
    if (session?.host) query.set('host', session.host)
    try {
      const res = await fetch(`/api/game?${query.toString()}`, { cache: 'no-store' })
      setIsReconnecting(false)
      if (res.status === 404) {
        setNotFound(true)
        return
      }
      if (res.status === 410) {
        clearSession(rawCode)
        setRoomClosed(true)
        setSession(null)
        setS(null)
        setRendered(null)
        return
      }
      if (res.ok) {
        const data = (await res.json()) as GameState
        if (data.closed) {
          clearSession(rawCode)
          setRoomClosed(true)
          setSession(null)
          setS(null)
          setRendered(null)
          return
        }
        if (session?.id && data.kicked) {
          leftExplicitlyRef.current = true
          clearSession(rawCode)
          setSession(null)
          setErr('You were removed from this room by the host.')
          setS(data)
          return
        }
        if (session?.id && !session?.host && data.inactiveRemoved) {
          leftExplicitlyRef.current = true
          clearSession(rawCode)
          setSession(null)
          setErr('You were removed from the room after 30 seconds of inactivity.')
          setS(data)
          return
        }
        setNotFound(false)
        setS(data)
      }
    } catch {
      // Never clear session on transient network drops, phone calls, or tab switches
      setIsReconnecting(true)
    }
  }, [rawCode, session?.id, session?.host])

  const pollPhase = s?.phase ?? 'lobby'
  useEffect(() => {
    if (!hydrated || !rawCode) return
    fetchState()

    const pollMs =
      pollPhase === 'countdown'
        ? 600
        : pollPhase === 'question'
          ? 1400
          : pollPhase === 'finished'
            ? 4000
            : 2200
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      fetchState()
    }, pollMs)

    const onVisibility = () => {
      if (!document.hidden) fetchState()
    }
    const onOnline = () => {
      fetchState()
    }
    const onFocus = () => {
      fetchState()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', onOnline)
    window.addEventListener('focus', onFocus)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('focus', onFocus)
    }
  }, [hydrated, rawCode, pollPhase, fetchState])

  // Track user activity & auto-remove non-host players after 30s of inactivity
  useEffect(() => {
    if (
      !hydrated ||
      !rawCode ||
      !session?.id ||
      session?.host ||
      s?.phase === 'finished' ||
      s?.lobbyLocked
    ) {
      return
    }
    lastActivityRef.current = Date.now()
    let lastMoveAt = 0

    const markActive = () => {
      lastActivityRef.current = Date.now()
    }
    const onMouseMove = () => {
      const now = Date.now()
      if (now - lastMoveAt < 2000) return
      lastMoveAt = now
      lastActivityRef.current = now
    }

    window.addEventListener('pointerdown', markActive, { passive: true })
    window.addEventListener('keydown', markActive, { passive: true })
    window.addEventListener('touchstart', markActive, { passive: true })
    window.addEventListener('scroll', markActive, { passive: true })
    window.addEventListener('mousemove', onMouseMove, { passive: true })

    const idleCheck = setInterval(() => {
      if (leftExplicitlyRef.current) return
      if (latestPhaseRef.current === 'finished') return
      if (Date.now() - lastActivityRef.current >= 30_000) {
        leftExplicitlyRef.current = true
        sendLeaveBeacon(rawCode, session.id!)
        clearSession(rawCode)
        setSession(null)
        setErr('You were removed from the room after 30 seconds of inactivity.')
        void fetchState()
      }
    }, 1000)

    return () => {
      clearInterval(idleCheck)
      window.removeEventListener('pointerdown', markActive)
      window.removeEventListener('keydown', markActive)
      window.removeEventListener('touchstart', markActive)
      window.removeEventListener('scroll', markActive)
      window.removeEventListener('mousemove', onMouseMove)
    }
  }, [hydrated, rawCode, session?.id, session?.host, s?.phase, s?.lobbyLocked, sendLeaveBeacon, fetchState])

  // Live 1-second tick for scheduled rooms + immediate unlock fetch at T-15:00
  useEffect(() => {
    if (!s?.scheduledFor || s.phase !== 'lobby') {
      unlockFetchedRef.current = false
      return
    }
    setNowTick(Date.now())
    const tick = setInterval(() => {
      const now = Date.now()
      setNowTick(now)
      if (s.lobbyLocked && s.lobbyOpensAt && now >= s.lobbyOpensAt && !unlockFetchedRef.current) {
        unlockFetchedRef.current = true
        void fetchState()
      }
    }, 1000)
    return () => clearInterval(tick)
  }, [s?.scheduledFor, s?.phase, s?.lobbyLocked, s?.lobbyOpensAt, fetchState])

  // Ensure host's saved session doesn't expire before a scheduled quiz finishes
  useEffect(() => {
    if (!rawCode || !session?.host || !s?.scheduledFor) return
    const targetExpiry = s.scheduledFor + 24 * 60 * 60 * 1000
    const marker = `${rawCode}:${targetExpiry}`
    if (extendedExpiryForRef.current === marker) return
    if (!session.expiresAt || session.expiresAt < targetExpiry) {
      extendedExpiryForRef.current = marker
      writeSession(rawCode, { ...session, expiresAt: targetExpiry })
    }
  }, [rawCode, session, s?.scheduledFor])

  // Automatically remove non-host player from waiting room / game on tab close or leaving the page
  useEffect(() => {
    mountedAtRef.current = Date.now()
    const leaveIfActivePlayer = (clearLocal: boolean) => {
      if (leftExplicitlyRef.current) return
      const cur = latestSessionRef.current
      if (!rawCode || !cur?.id || cur.host) return
      if (latestPhaseRef.current === 'finished') return
      leftExplicitlyRef.current = true
      sendLeaveBeacon(rawCode, cur.id)
      if (clearLocal) clearSession(rawCode)
    }

    const onPageHide = () => {
      leaveIfActivePlayer(false)
    }
    window.addEventListener('pagehide', onPageHide)

    return () => {
      window.removeEventListener('pagehide', onPageHide)
      // Avoid firing during React Strict Mode's immediate dev remount
      if (Date.now() - mountedAtRef.current > 400) {
        leaveIfActivePlayer(true)
      }
    }
  }, [rawCode, sendLeaveBeacon])

  useEffect(() => {
    if (!s) return
    const nextKey = `${s.phase}-${s.q}`
    if (!activeStageKeyRef.current) {
      activeStageKeyRef.current = nextKey
      setRendered(s)
      return
    }
    if (activeStageKeyRef.current === nextKey) {
      setRendered(s)
      return
    }
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current)
    setExiting(true)
    exitTimerRef.current = setTimeout(() => {
      activeStageKeyRef.current = nextKey
      setRendered(s)
      setExiting(false)
    }, 160)
  }, [s])

  useEffect(() => {
    return () => {
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (rendered?.phase === 'question' || rendered?.phase === 'countdown') {
      setPicked(rendered.myRound?.choice ?? null)
      setTypedInput('')
      setShowPersonalAudio(false)
      const url = rendered.question?.audioUrl
      if (url && preloadedAudioRef.current.get(url)?.readyState && (preloadedAudioRef.current.get(url)?.readyState ?? 0) >= 3) {
        setAudioStatus('ready')
      } else {
        setAudioStatus('loading')
      }
    }
  }, [rendered?.phase, rendered?.q, rendered?.myRound?.choice, rendered?.question?.audioUrl])

  // Eagerly preload current & next recitation audio URLs so playback starts instantly
  useEffect(() => {
    const urls = [s?.question?.audioUrl, s?.nextAudioUrl].filter(
      (u): u is string => typeof u === 'string' && u.startsWith('https://cdn.islamic.network/')
    )
    if (urls.length === 0) return
    const cache = preloadedAudioRef.current
    for (const url of urls) {
      if (cache.has(url)) continue
      try {
        const el = new Audio()
        el.preload = 'auto'
        el.src = url
        el.load()
        if (cache.size >= 6) {
          const oldest = cache.keys().next().value
          if (oldest) cache.delete(oldest)
        }
        cache.set(url, el)
      } catch {
        // Ignore audio preload errors in restricted browsers
      }
    }
  }, [s?.question?.audioUrl, s?.nextAudioUrl])

  const handleToggleRecitation = (action: 'toggle' | 'replay') => {
    const el = audioElRef.current
    if (!el) return
    try {
      if (action === 'replay') {
        el.currentTime = 0
        void el.play().catch(() => setAudioStatus('error'))
        return
      }
      if (el.paused) {
        void el.play().catch(() => setAudioStatus('error'))
      } else {
        el.pause()
      }
    } catch {
      setAudioStatus('error')
    }
  }

  useEffect(() => {
    if (rendered?.phase === 'reveal' || rendered?.phase === 'leaderboard') {
      setBarsReady(false)
      const raf = requestAnimationFrame(() => {
        const t = setTimeout(() => setBarsReady(true), 80)
        return () => clearTimeout(t)
      })
      return () => cancelAnimationFrame(raf)
    }
    setBarsReady(false)
  }, [rendered?.phase, rendered?.q])

  // Web Audio countdown tick & stage cues
  useEffect(() => {
    if (!soundOn || !rendered || isRemoteMode) return
    if (rendered.phase === 'countdown' && (rendered.countdownLeft ?? 0) > 0) {
      const k = 100 + (rendered.countdownLeft ?? 0)
      if (lastTickRef.current !== k) {
        lastTickRef.current = k
        playTick()
      }
    } else if (rendered.phase === 'question' && rendered.left > 0 && rendered.left <= 5) {
      if (lastTickRef.current !== rendered.left) {
        lastTickRef.current = rendered.left
        playTick()
      }
    } else if (rendered.phase !== 'question' && rendered.phase !== 'countdown') {
      lastTickRef.current = -1
    }

    const chimeKey = `${rendered.phase}-${rendered.q}`
    if (lastChimeKeyRef.current === chimeKey) return
    if (rendered.phase === 'reveal') {
      lastChimeKeyRef.current = chimeKey
      playReveal(session?.host ? true : Boolean(rendered.myRound?.correct))
    } else if (rendered.phase === 'finished') {
      lastChimeKeyRef.current = chimeKey
      playFanfare()
    }
  }, [soundOn, rendered, session?.host, isRemoteMode])

  const post = useCallback(async (body: object) => {
    try {
      const res = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      setErr(data.error ?? '')
      return res.ok ? data : null
    } catch {
      setErr('Network error. Please try again.')
      return null
    }
  }, [])

  const runHostAction = useCallback(
    async (action: string, extra?: Record<string, unknown>) => {
      if (!session?.host || busy) return
      setBusy(true)
      try {
        const d = await post({ action, code: rawCode, host: session.host, ...(extra ?? {}) })
        if (d) await fetchState()
      } finally {
        setBusy(false)
      }
    },
    [session?.host, busy, post, rawCode, fetchState]
  )

  const handleNext = useCallback(() => runHostAction('next'), [runHostAction])
  const handlePrev = useCallback(() => runHostAction('prev'), [runHostAction])
  const handleEndTimer = useCallback(() => runHostAction('end_timer'), [runHostAction])
  const handleExtendTimer = useCallback(() => runHostAction('extend_timer'), [runHostAction])
  const handleResetQuestion = useCallback(() => runHostAction('reset_question'), [runHostAction])
  const handleOpenLobbyEarly = useCallback(() => runHostAction('open_lobby_early'), [runHostAction])
  const handleKick = useCallback(
    (playerId: string) => runHostAction('kick', { playerId }),
    [runHostAction]
  )

  const updateSettings = useCallback(
    async (patch: Partial<RoomSettings>) => {
      if (!session?.host || !rendered) return
      const next = { ...rendered.settings, ...patch }
      await post({ action: 'settings', code: rawCode, host: session.host, ...next })
      await fetchState()
    },
    [session?.host, rendered, post, rawCode, fetchState]
  )

  const handlePlayAgain = useCallback(async () => {
    if (!session?.host || busy) return
    setBusy(true)
    try {
      let questions: unknown[] | undefined
      let keys: string[] = []
      const gRes = await fetch('/api/questions/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          count: rendered?.total ?? 10,
          category: 'all',
          mode: 'mixed',
          excludeKeys: readRecentQuestionKeys(),
        }),
      }).catch(() => null)
      if (gRes && gRes.ok) {
        const gData = await gRes.json().catch(() => ({}))
        if (Array.isArray(gData.questions)) questions = gData.questions
        if (Array.isArray(gData.questionKeys)) keys = gData.questionKeys
      }
      const d = await post({
        action: 'play_again',
        code: rawCode,
        host: session.host,
        ...(questions ? { questions } : {}),
      })
      if (d) {
        if (keys.length > 0) recordRecentQuestionKeys(keys)
        await fetchState()
      }
    } finally {
      setBusy(false)
    }
  }, [session?.host, busy, rendered?.total, post, rawCode, fetchState])

  // Auto-advance reveal -> leaderboard -> next question (host-driven, pauseable)
  useEffect(() => {
    const phase = rendered?.phase
    const qIdx = rendered?.q ?? -1
    const enabled = rendered?.settings?.autoAdvance !== false
    if (!enabled || (phase !== 'reveal' && phase !== 'leaderboard')) {
      setAutoCountdown(null)
      return
    }
    const serverIn = rendered?.autoNextIn
    const fallback = phase === 'reveal' ? 6 : (rendered?.settings?.leaderboardSeconds ?? 10)
    const initial = typeof serverIn === 'number' && serverIn >= 0 ? serverIn : fallback
    setAutoCountdown(initial)
  }, [rendered?.phase, rendered?.q, rendered?.autoNextIn, rendered?.settings?.autoAdvance, rendered?.settings?.leaderboardSeconds])

  useEffect(() => {
    const phase = rendered?.phase
    const enabled = rendered?.settings?.autoAdvance !== false
    if (!enabled || autoPaused || (phase !== 'reveal' && phase !== 'leaderboard')) return
    if (autoCountdown === null) return

    const stageKey = `${phase}-${rendered?.q ?? -1}`
    if (autoCountdown <= 0) {
      if (session?.host && !busy && lastAutoKeyRef.current !== stageKey) {
        lastAutoKeyRef.current = stageKey
        void handleNext()
      }
      return
    }

    const t = setTimeout(() => {
      setAutoCountdown(prev => (prev === null ? null : Math.max(0, prev - 1)))
    }, 1000)
    return () => clearTimeout(t)
  }, [autoCountdown, autoPaused, rendered?.phase, rendered?.q, rendered?.settings?.autoAdvance, session?.host, busy, handleNext])

  // Expanded Host Keyboard Presenter Controls
  useEffect(() => {
    if (!session?.host || !rendered) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showQrModal) {
          e.preventDefault()
          setShowQrModal(false)
        }
        if (showRemoteModal) {
          e.preventDefault()
          setShowRemoteModal(false)
        }
        return
      }
      if (showQrModal || showRemoteModal) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target as HTMLElement | null
      const tag = el?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) {
        return
      }

      const lower = e.key.toLowerCase()
      if (lower === 'q') {
        e.preventDefault()
        setShowQrModal(prev => !prev)
        return
      }
      if (lower === 'f') {
        e.preventDefault()
        toggleFullscreen()
        return
      }
      if (lower === 'm') {
        e.preventDefault()
        toggleSound()
        return
      }
      if (lower === 'h' && rendered.phase === 'reveal') {
        e.preventDefault()
        updateSettings({ hideResults: !rendered.settings.hideResults })
        return
      }

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (rendered.phase === 'lobby' && rendered.board.length === 0) return
        if (rendered.phase === 'finished') return
        e.preventDefault()
        handleNext()
        return
      }

      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (rendered.phase === 'lobby') return
        e.preventDefault()
        handlePrev()
        return
      }

      if (e.key === 'Enter') {
        if (tag === 'BUTTON' || tag === 'A') return
        if (
          (rendered.phase === 'lobby' && rendered.board.length > 0) ||
          rendered.phase === 'reveal' ||
          rendered.phase === 'leaderboard'
        ) {
          e.preventDefault()
          handleNext()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    session?.host,
    rendered,
    showQrModal,
    showRemoteModal,
    handleNext,
    handlePrev,
    toggleFullscreen,
    toggleSound,
    updateSettings,
  ])

  const sendReaction = async (emoji: string) => {
    const res = await fetch('/api/game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'react', code: rawCode, emoji }),
    })
    if (res.ok) {
      await fetchState()
    }
  }

  const handleInlineJoin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!joinName.trim()) {
      setErr('Enter your nickname to join.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const d = await post({
        action: 'join',
        code: rawCode,
        name: joinName.trim(),
        avatar: joinAvatar,
        ...(joinTeam ? { team: joinTeam } : {}),
      })
      if (!d) return
      const nextSession: RoomSession = {
        id: d.id,
        name: joinName.trim(),
        avatar: d.avatar ?? joinAvatar,
        ...(d.team ? { team: d.team } : {}),
      }
      writeSession(rawCode, nextSession)
      leftExplicitlyRef.current = false
      lastActivityRef.current = Date.now()
      setSession(nextSession)
      await fetchState()
    } finally {
      setBusy(false)
    }
  }

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!joinName.trim()) {
      setErr('Enter your nickname to reserve your spot.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const d = await post({
        action: 'rsvp',
        code: rawCode,
        name: joinName.trim(),
        avatar: joinAvatar,
        ...(joinTeam ? { team: joinTeam } : {}),
        ...(session?.rsvpId ? { rsvpId: session.rsvpId } : {}),
      })
      if (!d) return
      const nextSession: RoomSession = {
        rsvpId: d.rsvpId,
        name: d.name ?? joinName.trim(),
        avatar: d.avatar ?? joinAvatar,
        ...(d.team ? { team: d.team } : {}),
        expiresAt: (s?.scheduledFor ?? Date.now()) + 24 * 60 * 60 * 1000,
      }
      writeSession(rawCode, nextSession)
      setSession(nextSession)
      await fetchState()
    } finally {
      setBusy(false)
    }
  }

  const handleCancelRsvp = async () => {
    if (!session?.rsvpId || busy) return
    setBusy(true)
    setErr('')
    try {
      const d = await post({
        action: 'cancel_rsvp',
        code: rawCode,
        rsvpId: session.rsvpId,
      })
      if (d) {
        clearSession(rawCode)
        setSession(null)
        await fetchState()
      }
    } finally {
      setBusy(false)
    }
  }

  const handleAnswer = async (choice: number) => {
    if (!session?.id || picked !== null || rendered?.phase !== 'question') return
    setPicked(choice)
    if (soundOn) playLockIn()
    const d = await post({ action: 'answer', code: rawCode, id: session.id, choice })
    if (!d) {
      setPicked(null)
      return
    }
    await fetchState()
  }

  const handleTypedSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!session?.id || picked !== null || rendered?.phase !== 'question') return
    if (!typedInput.trim()) return
    setPicked(0)
    if (soundOn) playLockIn()
    const d = await post({
      action: 'answer',
      code: rawCode,
      id: session.id,
      textAnswer: typedInput.trim(),
    })
    if (!d) {
      setPicked(null)
      return
    }
    await fetchState()
  }

  const copyText = async (value: string, kind: 'link' | 'code' | 'remote' | 'hostLink') => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
      setTimeout(() => setCopied(prev => (prev === kind ? null : prev)), 2000)
    } catch {
      setErr('Could not copy automatically.')
    }
  }

  const handleDownloadQr = () => {
    if (!qr || typeof document === 'undefined') return
    const a = document.createElement('a')
    a.href = qr
    a.download = `aayahplay-room-${rawCode}-qr.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const handleLobbyUpdateQuestions = useCallback(
    async (
      nextCount?: number,
      nextMode?: GeneratorMode,
      nextCategory?: GeneratorCategory
    ) => {
      if (!session?.host || lobbyUpdatingQ) return
      const targetMode = nextMode ?? lobbyMode
      const targetCategory = nextCategory ?? lobbyCategory
      const rawCount = nextCount ?? rendered?.total ?? 10
      const clamped = Math.max(1, Math.min(50, Math.floor(rawCount)))
      setLobbyUpdatingQ(true)
      setErr('')
      try {
        const gRes = await fetch('/api/questions/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            count: clamped,
            category: targetCategory,
            mode: targetMode,
            excludeKeys: readRecentQuestionKeys(),
          }),
        })
        const gData = await gRes.json().catch(() => ({}))
        if (!gRes.ok || !Array.isArray(gData.questions) || gData.questions.length === 0) {
          setErr(gData.error ?? 'Could not update questions.')
          return
        }
        const modeLabel =
          LOBBY_MODES.find(m => m.value === targetMode)?.label ?? 'Mixed'
        const catLabel =
          getLobbyCategories(targetMode).find(c => c.value === targetCategory)?.label ??
          'All Topics'
        const ok = await post({
          action: 'update_questions',
          code: rawCode,
          host: session.host,
          title: `${modeLabel} · ${catLabel}`,
          questions: gData.questions,
        })
        if (ok) {
          if (Array.isArray(gData.questionKeys)) recordRecentQuestionKeys(gData.questionKeys)
          setLobbyCountDraft(String(gData.questions.length))
          await fetchState()
        }
      } finally {
        setLobbyUpdatingQ(false)
      }
    },
    [session?.host, lobbyUpdatingQ, lobbyMode, lobbyCategory, rendered?.total, post, rawCode, fetchState]
  )

  const handleHostJoinAsPlayer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!session?.host || hostJoinBusy) return
    const cleanName = hostJoinName.trim()
    if (!cleanName) {
      setErr('Enter your display name to join as a player.')
      return
    }
    setHostJoinBusy(true)
    setErr('')
    try {
      const data = await post({
        action: 'join',
        code: rawCode,
        host: session.host,
        name: cleanName,
        avatar: hostJoinAvatar,
        ...(hostJoinTeam ? { team: hostJoinTeam } : {}),
      })
      if (!data?.id) return
      const nextSession: RoomSession = {
        ...session,
        id: data.id,
        name: cleanName,
        avatar: data.avatar,
        team: data.team ?? undefined,
      }
      writeSession(rawCode, nextSession)
      setSession(nextSession)
      setShowHostJoin(false)
      setHostJoinName('')
      trackEvent('host_joined_as_player', { code: rawCode })
      await fetchState()
    } finally {
      setHostJoinBusy(false)
    }
  }

  const handleHostLeavePlayer = async () => {
    if (!session?.host || !session.id) return
    try {
      await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave', code: rawCode, id: session.id }),
      })
    } catch {
      // Ignore transient errors
    }
    const presenterOnly: RoomSession = { host: session.host }
    writeSession(rawCode, presenterOnly)
    setSession(presenterOnly)
    await fetchState()
  }

  const handleLeave = async () => {
    leftExplicitlyRef.current = true
    try {
      if (session?.host && rawCode) {
        await fetch('/api/game', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'close_room', code: rawCode, host: session.host }),
          keepalive: true,
        })
      } else if (session?.id && rawCode) {
        await fetch('/api/game', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'leave', code: rawCode, id: session.id }),
          keepalive: true,
        })
      }
    } catch {
      // Proceed leaving even if network dropped
    }
    clearSession(rawCode)
    router.push('/')
  }

  const handleHostNew = async () => {
    if (busy) return
    setBusy(true)
    try {
      let generatedQuestions: unknown[] | undefined
      let generatedKeys: string[] = []
      const gRes = await fetch('/api/questions/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          count: 10,
          category: 'all',
          mode: 'mixed',
          excludeKeys: readRecentQuestionKeys(),
        }),
      }).catch(() => null)
      if (gRes && gRes.ok) {
        const gData = await gRes.json().catch(() => ({}))
        if (Array.isArray(gData.questions)) generatedQuestions = gData.questions
        if (Array.isArray(gData.questionKeys)) generatedKeys = gData.questionKeys
      }
      const d = await post({
        action: 'create',
        ...(generatedQuestions
          ? { title: 'Mixed · All 114 Surahs', questions: generatedQuestions }
          : {}),
      })
      if (!d) return
      if (generatedKeys.length > 0) recordRecentQuestionKeys(generatedKeys)
      writeSession(d.code, { host: d.host })
      router.push(`/play/${d.code}`)
    } finally {
      setBusy(false)
    }
  }

  const stageClass = exiting ? 'stage-exit-left' : 'stage-enter'
  const view = rendered
  const baseTheme = getTheme(view?.settings?.theme)
  const theme = baseTheme.id === 'alabaster' && siteDark ? getTheme('midnight') : baseTheme
  const isCustomTheme = baseTheme.id !== 'alabaster'
  const themeBgStyle = isCustomTheme
    ? { backgroundColor: theme.bg, color: theme.text }
    : undefined
  const themeCardStyle = isCustomTheme
    ? { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }
    : undefined
  const playerCount = view?.board.length ?? 0
  const totalVotes = view?.question?.counts?.reduce((acc, n) => acc + n, 0) ?? 0
  const roundSeconds = view?.roundSeconds ?? view?.settings?.seconds ?? 20
  const timePercent =
    view?.phase === 'question'
      ? Math.max(0, Math.min(100, (view.left / Math.max(1, roundSeconds)) * 100))
      : 0
  const reactions = view?.reactions ?? []
  const shareUrl = origin ? `${origin}/join?code=${rawCode}` : `/join?code=${rawCode}`
  const remoteUrl =
    origin && session?.host
      ? `${origin}/play/${rawCode}?remote=${encodeURIComponent(session.host)}`
      : ''
  const hostRestoreUrl =
    origin && session?.host
      ? `${origin}/play/${rawCode}?host=${encodeURIComponent(session.host)}`
      : ''
  const scheduledCountdownTarget = s?.scheduledFor ?? view?.scheduledFor ?? null
  const scheduledParts = scheduledCountdownTarget
    ? getCountdownParts(scheduledCountdownTarget, nowTick)
    : null
  const formattedCode = rawCode.length === 6 ? `${rawCode.slice(0, 3)} ${rawCode.slice(3)}` : rawCode
  const isTypeAnswer = view?.question?.type === 'type-answer'
  const isInRoom = Boolean(session?.host || session?.id)
  const isRsvped = Boolean(session?.rsvpId && !isInRoom)

  // ==================== MENTIMOTE PRIVATE HOST PHONE REMOTE ====================
  if (isRemoteMode && session?.host) {
    return (
      <div className="flex min-h-screen flex-col bg-[#0B1120] p-4 text-white">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4">
          <div className="flex items-center justify-between rounded-xl border border-white/15 bg-white/8 px-4 py-3">
            <div>
              <p className="text-[10px] font-bold tracking-widest text-[#60A5FA] uppercase">
                Host Remote · Mentimote
              </p>
              <p className="text-lg font-extrabold tabular-nums">Room {formattedCode}</p>
            </div>
            <span className="rounded-full bg-[#196CFF] px-3 py-1 text-[11px] font-bold uppercase">
              {view?.phase ?? 'sync'}
            </span>
          </div>

          {view?.question && (
            <div className="rounded-2xl border border-white/15 bg-white/8 p-5">
              <div className="flex items-center justify-between text-xs font-bold text-[#94A3B8]">
                <span>
                  Q{Math.max(1, view.q + 1)} / {view.total}
                </span>
                <span className="tabular-nums">
                  {view.answered} / {playerCount} answered
                  {view.phase === 'question' ? ` · ${view.left}s` : ''}
                </span>
              </div>
              <p className="mt-2 text-base font-extrabold text-white">
                {view.question.prompt}
              </p>
              <div className="mt-4 rounded-xl border border-[#0F9D7A]/50 bg-[#0F9D7A]/15 p-3.5">
                <p className="text-[10px] font-bold tracking-wider text-[#34D399] uppercase">
                  Private Answer (Host Only)
                </p>
                <p className="mt-1 text-lg font-extrabold text-white">
                  <ArabicAwareText text={view.question.hostAnswer ?? '—'} />
                </p>
                {view.question.hostContext && (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                    <ArabicAwareText text={view.question.hostContext} />
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={busy || !view || view.phase === 'lobby'}
              onClick={handlePrev}
              className="rounded-xl border border-white/20 bg-white/10 py-4 text-sm font-extrabold text-white disabled:opacity-40"
            >
              ← Prev
            </button>
            <button
              type="button"
              disabled={busy || !view || view.phase === 'finished'}
              onClick={handleNext}
              className="rounded-xl bg-[#196CFF] py-4 text-sm font-extrabold text-white disabled:opacity-40"
            >
              {view?.phase === 'lobby' ? 'Start →' : 'Next →'}
            </button>
            <button
              type="button"
              disabled={busy || view?.phase !== 'question'}
              onClick={handleExtendTimer}
              className="rounded-xl border border-white/15 bg-white/8 py-3.5 text-xs font-bold text-[#FCD34D] disabled:opacity-40"
            >
              +10s Timer
            </button>
            <button
              type="button"
              disabled={busy || view?.phase !== 'question'}
              onClick={handleEndTimer}
              className="rounded-xl border border-white/15 bg-white/8 py-3.5 text-xs font-bold text-[#FCA5A5] disabled:opacity-40"
            >
              End Timer
            </button>
            <button
              type="button"
              disabled={busy || !view || view.q < 0}
              onClick={handleResetQuestion}
              className="rounded-xl border border-white/15 bg-white/8 py-3.5 text-xs font-bold text-white disabled:opacity-40"
            >
              Replay Q
            </button>
            <button
              type="button"
              disabled={busy || !view}
              onClick={() => updateSettings({ hideResults: !view?.settings.hideResults })}
              className="rounded-xl border border-white/15 bg-white/8 py-3.5 text-xs font-bold text-white disabled:opacity-40"
            >
              {view?.settings.hideResults ? 'Show Bars' : 'Hide Bars'}
            </button>
          </div>

          {view?.phase === 'finished' && (
            <button
              type="button"
              onClick={handlePlayAgain}
              disabled={busy}
              className="rounded-xl bg-[#0F9D7A] py-4 text-sm font-extrabold text-white"
            >
              Play Again (Same Room)
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className={`${
        theme.isDark ? 'calligraphy-bg calligraphy-bg-dark' : 'calligraphy-bg'
      } flex flex-col bg-[#FAF9F6] text-[#101828] transition-colors duration-300 ${
        isFullscreen ? 'h-screen w-screen overflow-hidden' : 'min-h-screen'
      }`}
      style={themeBgStyle}
    >
      {!isFullscreen && (
        <Navbar
          inRoom
          roomCode={rawCode}
          isHost={Boolean(session?.host)}
          onLeave={handleLeave}
        />
      )}

      {/* Live Flat Reaction Overlay */}
      {reactions.length > 0 && (
        <div
          className="pointer-events-none fixed right-4 bottom-24 z-30 h-48 w-20 overflow-visible sm:right-8"
          aria-hidden="true"
        >
          {reactions.slice(-8).map((item, idx) => {
            const def = FLAT_REACTIONS.find(r => r.id === item.emoji)
            return (
              <span
                key={item.id}
                className="reaction-bubble absolute bottom-0 flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E7EC] bg-white shadow-sm"
                style={
                  {
                    right: `${(idx % 4) * 14}px`,
                    color: def?.color ?? '#196CFF',
                    '--r-drift': `${(idx % 2 === 0 ? 1 : -1) * (10 + (idx % 3) * 8)}px`,
                  } as React.CSSProperties
                }
              >
                <FlatReactionIcon id={item.emoji} className="h-4.5 w-4.5" />
              </span>
            )
          })}
        </div>
      )}

      {/* QR Code Modal (Join) */}
      {showQrModal && qr && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/60 p-4 backdrop-blur-[2px]"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-[#E4E7EC] bg-white p-6 text-center text-[#101828] shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <p className="text-xs font-bold tracking-[0.16em] text-[#196CFF] uppercase">
              Scan to Join
            </p>
            <p className="mt-1 text-2xl font-extrabold tracking-[0.08em] tabular-nums">
              {formattedCode}
            </p>
            <img
              src={qr}
              alt="Room QR code"
              className="mx-auto mt-4 h-52 w-52 rounded-xl border border-[#E4E7EC] p-2"
            />
            <button
              type="button"
              onClick={() => copyText(shareUrl, 'link')}
              className="mt-4 w-full rounded-xl border border-[#196CFF] bg-[#EEF4FF] py-2 text-xs font-extrabold text-[#196CFF]"
            >
              {copied === 'link' ? 'Share Link Copied!' : 'Copy Shareable Link'}
            </button>
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="mt-2 w-full rounded-xl bg-[#101828] py-2.5 text-sm font-bold text-white hover:bg-[#1D2939]"
            >
              Close (Esc)
            </button>
          </div>
        </div>
      )}

      {/* Mentimote Host Phone Remote Modal */}
      {showRemoteModal && remoteQr && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/60 p-4 backdrop-blur-[2px]"
          onClick={() => setShowRemoteModal(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-[#E4E7EC] bg-white p-6 text-center text-[#101828] shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <p className="text-xs font-bold tracking-[0.16em] text-[#4F46E5] uppercase">
              Mentimote Host Remote
            </p>
            <p className="mt-1 text-xs font-medium text-[#475467]">
              Scan with your phone to privately view answers and control slides.
            </p>
            <img
              src={remoteQr}
              alt="Host remote QR code"
              className="mx-auto mt-4 h-48 w-48 rounded-xl border border-[#E4E7EC] p-2"
            />
            <button
              type="button"
              onClick={() => copyText(remoteUrl, 'remote')}
              className="mt-4 w-full rounded-xl border border-[#4F46E5] bg-[#EEF2FF] py-2 text-xs font-extrabold text-[#4F46E5]"
            >
              {copied === 'remote' ? 'Remote Link Copied!' : 'Copy Private Remote Link'}
            </button>
            <button
              type="button"
              onClick={() => setShowRemoteModal(false)}
              className="mt-2 w-full rounded-xl bg-[#101828] py-2.5 text-sm font-bold text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Mentimeter Bottom-Right Live Voter / Player Counter Pill */}
      {!notFound && session && isInRoom && view && view.phase !== 'lobby' && view.phase !== 'finished' && (
        <div
          className="fixed right-3 bottom-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#101828] shadow-sm tabular-nums sm:right-6 sm:bottom-5 sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
          style={themeCardStyle}
          aria-live="polite"
        >
          <span className="text-[#196CFF]">
            <FlatUsersIcon className="h-4 w-4" />
          </span>
          {view.phase === 'question' || view.phase === 'reveal' ? (
            <span>
              {view.answered} / {playerCount}
            </span>
          ) : (
            <span>{playerCount}</span>
          )}
        </div>
      )}

      {/* Minimal Centered Mentimeter Presenter Pill (Desktop/Tablet) */}
      {!notFound && session?.host && view && view.phase !== 'finished' && (
        <div
          className={`fixed bottom-4 left-1/2 z-30 hidden -translate-x-1/2 items-center gap-0.5 rounded-full border px-2 py-1.5 text-white shadow-lg backdrop-blur-md md:flex ${
            theme.isDark
              ? 'border-white/15 bg-[#181F3A]/92'
              : 'border-white/12 bg-[#1D2939]/92'
          }`}
        >
          <button
            type="button"
            disabled={busy || view.phase === 'lobby'}
            onClick={handlePrev}
            title="Previous (←)"
            aria-label="Previous slide"
            className="rounded-full px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-white/12 disabled:opacity-30"
          >
            ←
          </button>
          <button
            type="button"
            disabled={busy || (view.phase === 'lobby' && (playerCount === 0 || Boolean(view.lobbyLocked)))}
            onClick={handleNext}
            title="Next (→)"
            className="rounded-full bg-[#196CFF] px-3.5 py-1.5 text-[11px] font-extrabold text-white transition-colors hover:bg-[#155EEF] disabled:opacity-40"
          >
            {view.phase === 'lobby' ? 'Start →' : 'Next →'}
          </button>
          {view.phase === 'question' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleExtendTimer}
                title="Add 10 seconds"
                className="rounded-full px-2.5 py-1.5 text-[11px] font-bold text-[#FCD34D] transition-colors hover:bg-white/12 disabled:opacity-40"
              >
                +10s
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleEndTimer}
                title="End timer early"
                className="rounded-full px-2.5 py-1.5 text-[11px] font-bold text-[#FCA5A5] transition-colors hover:bg-white/12 disabled:opacity-40"
              >
                End Timer
              </button>
            </>
          )}
          {(view.phase === 'question' || view.phase === 'reveal') && (
            <button
              type="button"
              disabled={busy}
              onClick={handleResetQuestion}
              title="Replay this question"
              className="rounded-full px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-white/12 disabled:opacity-40"
            >
              Replay
            </button>
          )}
          {view.phase === 'reveal' && (
            <button
              type="button"
              onClick={() => updateSettings({ hideResults: !view.settings.hideResults })}
              title="Toggle vote bars (H)"
              className="rounded-full px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-white/12"
            >
              {view.settings.hideResults ? 'Show' : 'Hide'}
            </button>
          )}
          <span className="mx-1 h-3.5 w-px bg-white/20" />
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            title="QR code (Q)"
            className="rounded-full px-2 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-white/12"
          >
            QR
          </button>
          <button
            type="button"
            onClick={() => setShowRemoteModal(true)}
            title="Phone remote"
            className="rounded-full px-2 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-white/12"
          >
            Remote
          </button>
          <button
            type="button"
            onClick={toggleSound}
            title="Mute (M)"
            className="rounded-full px-2 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-white/12"
          >
            {soundOn ? 'Sound' : 'Muted'}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Fullscreen (F)"
            className="rounded-full px-2 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-white/12"
          >
            {isFullscreen ? 'Exit' : 'Full'}
          </button>
        </div>
      )}

      <main
        className={`mx-auto flex w-full flex-1 flex-col px-4 sm:px-6 ${
          isFullscreen
            ? 'min-h-0 max-w-6xl overflow-hidden py-3 pb-16'
            : 'max-w-5xl pt-5 pb-28 sm:pb-32 lg:px-8'
        }`}
      >
        {isReconnecting && (
          <div
            role="status"
            aria-live="polite"
            className="stage-enter mx-auto mb-3 flex max-w-xl items-center justify-center gap-2 rounded-xl border border-[#FCD34D] bg-[#FEF3C7] px-4 py-2 text-xs font-bold text-[#92400E] sm:text-sm"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#D97706]" />
            <span>Connection interrupted — reconnecting… Your score is safe.</span>
          </div>
        )}

        {err && (
          <div
            role="alert"
            className="stage-enter mx-auto mb-3 flex max-w-xl items-center justify-center gap-2 rounded-xl border border-[#FECACA] bg-[#FFF1F1] px-4 py-2.5 text-xs font-semibold text-[#B42318] sm:text-sm"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FF5A5F] text-xs font-bold text-white">
              !
            </span>
            <span>{err}</span>
          </div>
        )}

        {roomClosed && (
          <section className="stage-enter mx-auto max-w-md rounded-2xl border border-[#E4E7EC] bg-white px-6 py-12 text-center text-[#101828]">
            <h1 className="text-2xl font-extrabold">Session Ended</h1>
            <p className="mt-2 text-sm text-[#475467]">
              The host has closed this room. Start a new quiz or join another game code.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/create"
                className="btn-slide rounded-xl bg-[#196CFF] px-5 py-2.5 text-sm font-bold text-white"
              >
                Host a New Quiz
              </Link>
              <Link
                href="/"
                className="btn-slide rounded-xl border border-[#D0D5DD] px-5 py-2.5 text-sm font-bold text-[#101828]"
              >
                Go Home
              </Link>
            </div>
          </section>
        )}

        {!roomClosed && notFound && (
          <section className="stage-enter mx-auto max-w-md rounded-2xl border border-[#E4E7EC] bg-white px-6 py-12 text-center text-[#101828]">
            <h1 className="text-2xl font-extrabold">Room not found</h1>
            <p className="mt-2 text-sm text-[#475467]">
              This game code may have expired or been mistyped.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/join"
                className="btn-slide rounded-xl bg-[#196CFF] px-5 py-2.5 text-sm font-bold text-white"
              >
                Try Another Code
              </Link>
              <Link
                href="/"
                className="btn-slide rounded-xl border border-[#D0D5DD] px-5 py-2.5 text-sm font-bold text-[#101828]"
              >
                Go Home
              </Link>
            </div>
          </section>
        )}

        {/* Player / Visitor Scheduled Quiz Countdown Screen */}
        {!roomClosed && !notFound && hydrated && !isInRoom && s?.lobbyLocked && s?.scheduledFor && scheduledParts && (
          <section className="stage-enter mx-auto max-w-lg rounded-2xl border border-[#E4E7EC] bg-white p-6 text-center text-[#101828] sm:p-9">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF4FF] px-3.5 py-1 text-xs font-bold tracking-wider text-[#196CFF] uppercase tabular-nums">
                Scheduled Quiz · Room {formattedCode}
              </span>
              {(s.rsvpCount ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#047857] tabular-nums">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0F9D7A]" aria-hidden="true" />
                  {s.rsvpCount} {s.rsvpCount === 1 ? 'player' : 'players'} registered
                </span>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
              {s.title || 'Live Quiz Session'}
            </h1>
            <p className="mt-2 text-sm font-bold text-[#101828]">
              {formatScheduledDateTime(s.scheduledFor)}
            </p>
            <p className="mt-0.5 text-xs font-medium text-[#667085]">
              Shown in your local time
            </p>

            <div className="mt-6 grid grid-cols-4 gap-2 sm:gap-3">
              {[
                { label: 'Days', value: scheduledParts.days },
                { label: 'Hours', value: scheduledParts.hours },
                { label: 'Mins', value: scheduledParts.minutes },
                { label: 'Secs', value: scheduledParts.seconds },
              ].map(cell => (
                <div
                  key={cell.label}
                  className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] px-2 py-3 sm:py-4"
                >
                  <p className="text-2xl font-extrabold tracking-tight text-[#101828] tabular-nums sm:text-3xl">
                    {String(cell.value).padStart(2, '0')}
                  </p>
                  <p className="mt-0.5 text-[10px] font-bold tracking-wider text-[#667085] uppercase">
                    {cell.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-[#BFDBFE] bg-[#EEF4FF] px-4 py-3 text-xs leading-relaxed font-medium text-[#1E3A8A]">
              Waiting room opens at{' '}
              <strong>{s.lobbyOpensAt ? formatShortTime(s.lobbyOpensAt) : '15 min before start'}</strong>{' '}
              (15 minutes before start). Reserve your spot now — you will stay counted even if you close this tab.
            </div>

            {isRsvped ? (
              <div className="mt-5 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-left text-[#065F46]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <PlayerAvatar avatarId={(session?.avatar as AvatarId) || joinAvatar} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-[#101828]">
                        Spot reserved as {session?.name || joinName}
                      </p>
                      <p className="text-xs font-medium text-[#065F46]">
                        Saved even if you close this tab.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCancelRsvp()}
                    className="shrink-0 cursor-pointer text-xs font-bold text-[#B42318] hover:underline disabled:opacity-50"
                  >
                    Cancel spot
                  </button>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#065F46]">
                  Come back 15 minutes before start — or leave this page open and it will unlock automatically.
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleRsvpSubmit}
                className="mt-5 space-y-4 rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-4 text-left"
              >
                <p className="text-xs font-bold tracking-wider text-[#344054] uppercase">
                  Reserve Your Spot
                </p>
                <input
                  id="rsvp-name"
                  maxLength={20}
                  placeholder="Enter your nickname"
                  value={joinName}
                  onChange={e => setJoinName(e.target.value)}
                  className="w-full rounded-xl border border-[#D0D5DD] bg-white px-4 py-3 text-base font-bold text-[#101828] focus:border-[#196CFF] focus:outline-none"
                />
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-bold tracking-wider text-[#475467] uppercase">
                      Avatar
                    </span>
                    <button
                      type="button"
                      onClick={() => setJoinAvatar(getRandomAvatar())}
                      className="cursor-pointer text-xs font-bold text-[#196CFF]"
                    >
                      Shuffle
                    </button>
                  </div>
                  <AvatarPicker value={joinAvatar} onChange={setJoinAvatar} />
                </div>
                {s.settings?.teamMode && (
                  <div>
                    <span className="mb-2 block text-[11px] font-bold tracking-wider text-[#475467] uppercase">
                      Team Preference
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setJoinTeam('')}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                          joinTeam === ''
                            ? 'border-[#101828] bg-[#101828] text-white'
                            : 'border-[#E4E7EC] bg-white text-[#475467]'
                        }`}
                      >
                        Auto Balance
                      </button>
                      {getActiveTeams(s.settings.teamCount ?? 2).map(t => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setJoinTeam(t.id)}
                          className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                            joinTeam === t.id ? 'text-white' : 'border-[#E4E7EC] bg-white text-[#101828]'
                          }`}
                          style={
                            joinTeam === t.id ? { backgroundColor: t.bg, borderColor: t.bg } : undefined
                          }
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: joinTeam === t.id ? '#FFFFFF' : t.bg }}
                          />
                          <span>{t.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-slide flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#196CFF] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#155EEF] disabled:opacity-60"
                >
                  <span>{busy ? 'Reserving…' : 'Reserve My Spot'}</span>
                  <span aria-hidden="true" className="btn-arrow">→</span>
                </button>
              </form>
            )}

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() =>
                  downloadQuizIcs({
                    title: s.title || 'aayahplay Live Quiz',
                    code: rawCode,
                    scheduledFor: s.scheduledFor!,
                    joinUrl: shareUrl,
                  })
                }
                className={`cursor-pointer rounded-full px-5 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
                  isRsvped
                    ? 'bg-[#196CFF] text-white hover:bg-[#155EEF]'
                    : 'border border-[#D0D5DD] bg-white text-[#101828] hover:border-[#196CFF] hover:text-[#196CFF]'
                }`}
              >
                Download Calendar Reminder (.ics)
              </button>
              <button
                type="button"
                onClick={() => copyText(shareUrl, 'link')}
                className="cursor-pointer rounded-full border border-[#D0D5DD] bg-white px-5 py-2.5 text-xs font-bold text-[#101828] transition-colors hover:border-[#196CFF] hover:text-[#196CFF] sm:text-sm"
              >
                {copied === 'link' ? 'Invite Link Copied!' : 'Copy Invite Link'}
              </button>
            </div>
          </section>
        )}

        {/* Inline Join Form */}
        {!roomClosed && !notFound && hydrated && !isInRoom && !(s?.lobbyLocked && s?.scheduledFor) && (
          <section className="stage-enter mx-auto max-w-lg rounded-2xl border border-[#E4E7EC] bg-white p-6 text-[#101828] sm:p-9">
            {isRsvped && (
              <div className="mb-5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs font-semibold text-[#065F46]">
                Waiting room is now open! Your spot is reserved as{' '}
                <strong>{session?.name || joinName}</strong> — tap Enter Waiting Room to join.
              </div>
            )}
            <div className="text-center">
              <span className="inline-flex rounded-full bg-[#EEF4FF] px-3.5 py-1 text-xs font-bold tracking-wider text-[#196CFF] uppercase tabular-nums">
                Room {formattedCode}
              </span>
              <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
                Join this live game
              </h1>
            </div>

            <form onSubmit={handleInlineJoin} className="mt-6">
              <div>
                <label
                  htmlFor="inline-name"
                  className="mb-1.5 block text-xs font-bold tracking-wider text-[#344054] uppercase"
                >
                  Nickname
                </label>
                <input
                  id="inline-name"
                  maxLength={20}
                  placeholder="Enter your name"
                  value={joinName}
                  onChange={e => setJoinName(e.target.value)}
                  className="w-full rounded-xl border border-[#D0D5DD] bg-[#FAF9F6] px-4 py-3 text-base font-bold text-[#101828] focus:border-[#196CFF] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="mt-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-[#344054] uppercase">
                    Avatar
                  </span>
                  <button
                    type="button"
                    onClick={() => setJoinAvatar(getRandomAvatar())}
                    className="text-xs font-bold text-[#196CFF]"
                  >
                    Shuffle
                  </button>
                </div>
                <AvatarPicker value={joinAvatar} onChange={setJoinAvatar} />
              </div>

              {s?.settings?.teamMode && (
                <div className="mt-5">
                  <span className="mb-2 block text-xs font-bold tracking-wider text-[#344054] uppercase">
                    Choose Team
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setJoinTeam('')}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                        joinTeam === ''
                          ? 'border-[#101828] bg-[#101828] text-white'
                          : 'border-[#E4E7EC] bg-white text-[#475467]'
                      }`}
                    >
                      Auto Balance
                    </button>
                    {getActiveTeams(s.settings.teamCount ?? 2).map(t => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setJoinTeam(t.id)}
                        className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                          joinTeam === t.id ? 'text-white' : 'border-[#E4E7EC] bg-white text-[#101828]'
                        }`}
                        style={
                          joinTeam === t.id ? { backgroundColor: t.bg, borderColor: t.bg } : undefined
                        }
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: joinTeam === t.id ? '#FFFFFF' : t.bg }}
                        />
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn-slide mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#196CFF] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#155EEF] disabled:opacity-60"
              >
                <span>{busy ? 'Joining…' : 'Enter Waiting Room'}</span>
                <span aria-hidden="true" className="btn-arrow">→</span>
              </button>
            </form>
          </section>
        )}

        {!notFound && hydrated && isInRoom && !view && (
          <BrandLoader fullScreen={false} label="Connecting to room…" />
        )}

        {/* ==================== 6-PHASE MENTIMETER ROOM ==================== */}
        {!notFound && session && isInRoom && view && (
          <div
            key={`${view.phase}-${view.q}`}
            className={`${stageClass} ${isFullscreen ? 'flex min-h-0 flex-1 flex-col' : ''}`}
          >
            {/* Whisper-Quiet Mentimeter Top Join Strip */}
            <div
              className={`mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E7EB] bg-white/95 px-3 py-2 text-xs font-medium text-[#5B6472] backdrop-blur-md sm:rounded-full sm:px-5 ${
                isFullscreen ? 'shrink-0' : ''
              }`}
              style={
                isCustomTheme
                  ? {
                      backgroundColor: theme.card,
                      borderColor: theme.border,
                      color: theme.muted,
                    }
                  : undefined
              }
            >
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span>Go to</span>
                <button
                  type="button"
                  onClick={() => copyText(shareUrl, 'link')}
                  className="font-semibold underline-offset-2 hover:underline"
                  style={{ color: theme.text }}
                  title="Copy shareable join link"
                >
                  {copied === 'link' ? 'Link copied!' : 'aayahplay.com'}
                </button>
                <span className="hidden sm:inline">and use the code</span>
                <span className="sm:hidden">·</span>
                <button
                  type="button"
                  onClick={() => copyText(rawCode, 'code')}
                  className="rounded-full bg-[#3B66F5]/12 px-2.5 py-0.5 font-extrabold tracking-[0.06em] text-[#3B66F5] tabular-nums"
                >
                  {copied === 'code' ? 'Copied' : formattedCode}
                </button>
                {session.host && qr && (
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#F7F7F5] px-2.5 py-0.5 text-[11px] font-bold text-[#101828] hover:border-[#3B66F5]"
                  >
                    <FlatQrIcon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">QR</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {session.host && (
                  <div className="hidden items-center gap-1 sm:flex">
                    {PRESENTER_THEMES.map(t => (
                      <button
                        key={t.id}
                        type="button"
                        title={`Theme: ${t.label}`}
                        aria-label={`Theme ${t.label}`}
                        onClick={() => updateSettings({ theme: t.id })}
                        className={`h-4 w-4 rounded-full border-2 transition-transform hover:scale-110 ${
                          theme.id === t.id ? 'border-[#3B66F5] scale-110' : 'border-[#CBD5E1]'
                        }`}
                        style={{ backgroundColor: t.swatch }}
                      />
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={toggleSound}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#F7F7F5] px-2.5 py-1 text-[11px] font-bold text-[#101828] hover:border-[#3B66F5]"
                >
                  <FlatSoundIcon muted={!soundOn} className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{soundOn ? 'Sound' : 'Muted'}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#F7F7F5] px-2.5 py-1 text-[11px] font-bold text-[#101828] hover:border-[#3B66F5]"
                >
                  <FlatFullscreenIcon active={isFullscreen} className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Full'}</span>
                </button>
              </div>
            </div>

            {/* PHASE 1: OPEN MENTIMETER WAITING ROOM */}
            {view.phase === 'lobby' && (
              <div className={isFullscreen ? 'flex min-h-0 flex-1 flex-col gap-3' : 'space-y-5'}>
                <section
                  className={`flex flex-col rounded-2xl border p-4 sm:p-8 ${
                    theme.isDark
                      ? 'border-white/12 bg-[#11162B] text-[#F8FAFC]'
                      : 'border-[#E5E7EB] bg-white text-[#101828]'
                  } ${isFullscreen ? 'min-h-0 flex-1' : ''}`}
                >
                  {/* Editorial Left-Aligned Header + Top-Right QR Card */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold tracking-[0.14em] text-[#3B66F5] uppercase">
                        {view.title} · {view.total} Questions
                      </p>
                      <h1 className="mt-1.5 text-2xl font-extrabold tracking-[-0.03em] sm:text-5xl">
                        Waiting for players…
                      </h1>
                      <p
                        className={`mt-2 text-xs sm:text-sm ${
                          theme.isDark ? 'text-[#CBD5E1]' : 'text-[#5B6472]'
                        }`}
                      >
                        Scan the QR code or enter{' '}
                        <strong className="font-extrabold tracking-[0.06em] tabular-nums">
                          {formattedCode}
                        </strong>{' '}
                        at aayahplay.com
                      </p>
                      <div
                        className={`mt-2.5 inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold sm:text-xs ${
                          theme.isDark
                            ? 'border-white/12 bg-white/8 text-[#CBD5E1]'
                            : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#475467]'
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className={`h-3.5 w-3.5 shrink-0 ${
                            theme.isDark ? 'text-[#93C5FD]' : 'text-[#196CFF]'
                          }`}
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                        <span>
                          {view.settings.speedScoring
                            ? 'Wrong answer gives 0 points · Answer fast to get more points!'
                            : 'Fixed scoring · Every correct answer awards 1,000 points'}
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyText(shareUrl, 'link')}
                          className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                            theme.isDark
                              ? 'border-white/15 bg-white/10 text-white hover:bg-white/15'
                              : 'border-[#E5E7EB] bg-[#F7F7F5] text-[#101828] hover:border-[#3B66F5]'
                          }`}
                        >
                          {copied === 'link' ? 'Copied Link!' : 'Copy Shareable Link'}
                        </button>
                        {session.host && (
                          <>
                            <button
                              type="button"
                              onClick={() => setShowRemoteModal(true)}
                              className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                                theme.isDark
                                  ? 'border-white/15 bg-white/5 text-white hover:bg-white/15'
                                  : 'border-[#E5E7EB] bg-white text-[#475467] hover:border-[#101828]'
                              }`}
                            >
                              Phone Remote
                            </button>
                            <button
                              type="button"
                              onClick={toggleTestAudio}
                              className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                                theme.isDark
                                  ? 'border-white/15 bg-white/5 text-white hover:bg-white/15'
                                  : 'border-[#E5E7EB] bg-white text-[#475467] hover:border-[#101828]'
                              }`}
                            >
                              {testingAudio ? 'Stop Audio' : 'Test Audio'}
                            </button>
                            {!session.id ? (
                              <button
                                type="button"
                                onClick={() => setShowHostJoin(v => !v)}
                                className="rounded-full border border-[#3B66F5]/40 bg-[#3B66F5]/10 px-3.5 py-1.5 text-xs font-bold text-[#3B66F5] hover:bg-[#3B66F5]/15"
                              >
                                {showHostJoin ? 'Cancel' : 'Join as Player'}
                              </button>
                            ) : (
                              <>
                                <span className="rounded-full bg-[#3B66F5]/12 px-3 py-1 text-xs font-bold text-[#3B66F5]">
                                  Playing as {session.name}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleHostLeavePlayer()}
                                  className="rounded-full border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-bold hover:border-[#E85D75] hover:text-[#E85D75]"
                                >
                                  Presenter Only
                                </button>
                              </>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {session.host && qr && (
                      <div className="hidden shrink-0 rounded-xl border border-[#E5E7EB] bg-white p-2 shadow-md sm:block">
                        <img
                          src={qr}
                          alt="Scan to join"
                          className={isFullscreen ? 'h-24 w-24' : 'h-24 w-24 sm:h-28 sm:w-28'}
                        />
                      </div>
                    )}
                  </div>

                  {/* Host Scheduled Room Control Banner */}
                  {session.host && view.scheduledFor && view.lobbyLocked && scheduledParts && (
                    <div
                      className={`mt-4 rounded-2xl border p-4 sm:p-5 ${
                        theme.isDark
                          ? 'border-[#3B66F5]/40 bg-[#181F3A] text-[#F8FAFC]'
                          : 'border-[#BFDBFE] bg-[#EEF4FF] text-[#101828]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                              theme.isDark
                                ? 'bg-[#3B66F5]/25 text-[#93C5FD]'
                                : 'bg-white text-[#196CFF]'
                            }`}
                          >
                            Scheduled · Opens at {view.lobbyOpensAt ? formatShortTime(view.lobbyOpensAt) : 'T-15m'}
                          </span>
                          <p className="mt-2 text-base font-extrabold tracking-[-0.02em] sm:text-lg">
                            {formatScheduledDateTime(view.scheduledFor)}
                          </p>
                          <p
                            className={`mt-0.5 text-xs font-semibold tabular-nums ${
                              theme.isDark ? 'text-[#CBD5E1]' : 'text-[#344054]'
                            }`}
                          >
                            Starts in {scheduledParts.days > 0 ? `${scheduledParts.days}d ` : ''}
                            {String(scheduledParts.hours).padStart(2, '0')}h{' '}
                            {String(scheduledParts.minutes).padStart(2, '0')}m{' '}
                            {String(scheduledParts.seconds).padStart(2, '0')}s
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold tabular-nums ${
                            theme.isDark
                              ? 'bg-[#0F9D7A]/20 text-[#6EE7B7]'
                              : 'bg-white text-[#047857] border border-[#A7F3D0]'
                          }`}
                        >
                          <span className="h-2 w-2 rounded-full bg-[#0F9D7A]" aria-hidden="true" />
                          <span>{view.rsvpCount ?? 0} registered</span>
                        </span>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleOpenLobbyEarly()}
                          className="cursor-pointer rounded-full bg-[#196CFF] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#155EEF] disabled:opacity-60"
                        >
                          {busy ? 'Opening…' : 'Open Lobby Early'}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText(hostRestoreUrl, 'hostLink')}
                          className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-bold transition-colors ${
                            theme.isDark
                              ? 'border-white/20 bg-white/10 text-white hover:bg-white/15'
                              : 'border-[#BFDBFE] bg-white text-[#101828] hover:border-[#196CFF]'
                          }`}
                        >
                          {copied === 'hostLink' ? 'Host Link Copied!' : 'Copy Private Host Link'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadQuizIcs({
                              title: view.title || 'aayahplay Live Quiz',
                              code: rawCode,
                              scheduledFor: view.scheduledFor!,
                              joinUrl: shareUrl,
                            })
                          }
                          className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-bold transition-colors ${
                            theme.isDark
                              ? 'border-white/20 bg-white/10 text-white hover:bg-white/15'
                              : 'border-[#BFDBFE] bg-white text-[#101828] hover:border-[#196CFF]'
                          }`}
                        >
                          Download Calendar (.ics)
                        </button>
                        {qr && (
                          <button
                            type="button"
                            onClick={handleDownloadQr}
                            className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-bold transition-colors ${
                              theme.isDark
                                ? 'border-white/20 bg-white/10 text-white hover:bg-white/15'
                                : 'border-[#BFDBFE] bg-white text-[#101828] hover:border-[#196CFF]'
                            }`}
                          >
                            Download QR PNG
                          </button>
                        )}
                      </div>

                      <p
                        className={`mt-3 text-[11px] leading-relaxed ${
                          theme.isDark ? 'text-[#CBD5E1]' : 'text-[#475467]'
                        }`}
                      >
                        Save your Private Host Link so you can reopen host controls from any device before the quiz starts.
                      </p>
                    </div>
                  )}

                  {session.host && view.scheduledFor && !view.lobbyLocked && scheduledParts && (
                    <div
                      className={`mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-4 py-3 text-xs ${
                        theme.isDark
                          ? 'border-[#0F9D7A]/40 bg-[#0F9D7A]/15 text-[#A7F3D0]'
                          : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-extrabold">Waiting room is open</span>
                        <span className="mx-1.5 opacity-60">·</span>
                        <span className="font-semibold">
                          Scheduled start: {formatScheduledDateTime(view.scheduledFor)}
                        </span>
                        <span className="ml-2 inline-flex rounded-full bg-black/10 px-2 py-0.5 text-[11px] font-bold tabular-nums">
                          {scheduledParts.totalMs > 0
                            ? `Starts in ${scheduledParts.days > 0 ? `${scheduledParts.days}d ` : ''}${scheduledParts.hours > 0 ? `${scheduledParts.hours}h ` : ''}${String(scheduledParts.minutes).padStart(2, '0')}m ${String(scheduledParts.seconds).padStart(2, '0')}s`
                            : 'Start time reached — ready when you are'}
                        </span>
                        {(view.rsvpCount ?? 0) > 0 && (
                          <span className="ml-2 inline-flex rounded-full bg-black/10 px-2 py-0.5 text-[11px] font-bold tabular-nums">
                            {view.rsvpCount} registered · {playerCount} in lobby
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyText(hostRestoreUrl, 'hostLink')}
                          className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold ${
                            theme.isDark
                              ? 'border-white/20 bg-white/10 text-white'
                              : 'border-[#6EE7B7] bg-white text-[#065F46]'
                          }`}
                        >
                          {copied === 'hostLink' ? 'Host Link Copied!' : 'Copy Private Host Link'}
                        </button>
                        {qr && (
                          <button
                            type="button"
                            onClick={handleDownloadQr}
                            className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold ${
                              theme.isDark
                                ? 'border-white/20 bg-white/10 text-white'
                                : 'border-[#6EE7B7] bg-white text-[#065F46]'
                            }`}
                          >
                            Download QR PNG
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {session.host && !session.id && showHostJoin && (
                    <form
                      onSubmit={handleHostJoinAsPlayer}
                      className={`mt-4 rounded-xl border p-3.5 ${
                        theme.isDark
                          ? 'border-[#3B66F5]/40 bg-[#181F3A] text-white'
                          : 'border-[#BFDBFE] bg-[#EEF4FF]/70 text-[#101828]'
                      }`}
                    >
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          maxLength={20}
                          value={hostJoinName}
                          onChange={e => setHostJoinName(e.target.value)}
                          placeholder="Your display name"
                          className="min-w-0 flex-1 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-bold text-[#101828] sm:text-sm"
                        />
                        {view.settings.teamMode && (
                          <select
                            value={hostJoinTeam}
                            onChange={e => setHostJoinTeam(e.target.value as TeamId | '')}
                            className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-bold text-[#101828]"
                          >
                            <option value="">Auto Team</option>
                            {getActiveTeams(view.settings.teamCount ?? 2).map(t => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="submit"
                          disabled={hostJoinBusy || !hostJoinName.trim()}
                          className="shrink-0 rounded-lg bg-[#3B66F5] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#2E55DC] disabled:opacity-50"
                        >
                          {hostJoinBusy ? 'Joining…' : 'Join Game'}
                        </button>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <AvatarPicker value={hostJoinAvatar} onChange={setHostJoinAvatar} />
                        <span className="text-[11px] font-semibold opacity-80">
                          Answer key is hidden automatically while you play.
                        </span>
                      </div>
                    </form>
                  )}

                  {/* Open Scattered Character Avatar Crowd (responsive wrap on mobile) */}
                  {playerCount > 0 ? (
                    <>
                      {/* Mobile clean centered wrap grid when <= 16 players */}
                      {playerCount <= 16 && (
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 py-4 sm:hidden">
                          {view.board.map((p, idx) => {
                            const isMe = p.id === session.id
                            const danceClass = DANCE_CLASSES[idx % DANCE_CLASSES.length]
                            const dur = `${(3.4 + (idx % 4) * 0.55).toFixed(2)}s`
                            const delay = `-${((idx * 0.55) % 2.8).toFixed(2)}s`
                            return (
                              <div
                                key={`m-${p.id}`}
                                className="menti-spring-pop"
                              >
                                <div
                                  className={danceClass}
                                  style={
                                    {
                                      '--dance-dur': dur,
                                      '--dance-delay': delay,
                                    } as React.CSSProperties
                                  }
                                >
                                  <div className="group relative flex flex-col items-center">
                                    {session.host && (
                                      <button
                                        type="button"
                                        onClick={() => handleKick(p.id)}
                                        title={`Remove ${p.name}`}
                                        aria-label={`Remove ${p.name}`}
                                        className="absolute -top-1 -right-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-[#E85D75] text-xs font-extrabold text-white shadow"
                                      >
                                        ×
                                      </button>
                                    )}
                                    <PlayerAvatar
                                      avatarId={p.avatar}
                                      size="md"
                                      className={
                                        isMe
                                          ? 'shadow-md ring-3 ring-[#3B66F5] ring-offset-2'
                                          : `shadow-md ring-2 ${theme.isDark ? 'ring-[#11162B]' : 'ring-white'}`
                                      }
                                    />
                                    <span
                                      className={`mt-1 max-w-[84px] truncate rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-sm ${
                                        isMe
                                          ? 'bg-[#3B66F5] text-white'
                                          : theme.isDark
                                            ? 'bg-[#181F3A] text-[#F8FAFC]'
                                            : 'bg-[#F7F7F5] text-[#101828]'
                                      }`}
                                    >
                                      {p.name}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}

                      {/* Scattered dancing canvas (sm+ for <= 16, all screens for > 16) */}
                      <div
                        className={`relative mt-4 flex-1 overflow-hidden ${
                          isFullscreen ? 'min-h-0' : 'min-h-[260px] sm:min-h-[340px]'
                        } ${
                          playerCount > 16
                            ? 'flex flex-wrap items-center justify-center gap-3 p-2 sm:gap-4 sm:p-4'
                            : 'hidden sm:block'
                        }`}
                      >
                        {view.board.map((p, idx) => {
                          const isMe = p.id === session.id
                          const spot = getDanceSpot(idx, playerCount)
                          const danceClass = DANCE_CLASSES[idx % DANCE_CLASSES.length]
                          const dur = `${(3.4 + (idx % 4) * 0.55).toFixed(2)}s`
                          const delay = `-${((idx * 0.55) % 2.8).toFixed(2)}s`
                          const avatarNode = (
                            <div className="group relative flex scale-95 flex-col items-center sm:scale-100">
                              {session.host && (
                                <button
                                  type="button"
                                  onClick={() => handleKick(p.id)}
                                  title={`Remove ${p.name}`}
                                  aria-label={`Remove ${p.name}`}
                                  className="absolute -top-1 -right-2 z-10 hidden h-5 w-5 items-center justify-center rounded-full bg-[#E85D75] text-xs font-extrabold text-white shadow group-hover:flex"
                                >
                                  ×
                                </button>
                              )}
                              <PlayerAvatar
                                avatarId={p.avatar}
                                size={playerCount > 16 ? 'md' : 'lg'}
                                className={
                                  isMe
                                    ? 'shadow-md ring-3 ring-[#3B66F5] ring-offset-2'
                                    : `shadow-md ring-2 ${theme.isDark ? 'ring-[#11162B]' : 'ring-white'}`
                                }
                              />
                              <span
                                className={`mt-1.5 max-w-[100px] truncate rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${
                                  isMe
                                    ? 'bg-[#3B66F5] text-white'
                                    : theme.isDark
                                      ? 'bg-[#181F3A] text-[#F8FAFC]'
                                      : 'bg-[#F7F7F5] text-[#101828]'
                                }`}
                              >
                                {p.name}
                              </span>
                            </div>
                          )

                          if (playerCount <= 16) {
                            return (
                              <div
                                key={p.id}
                                style={{ left: spot.left, top: spot.top }}
                                className="absolute -translate-x-1/2 -translate-y-1/2"
                              >
                                <div className="menti-spring-pop">
                                  <div
                                    className={danceClass}
                                    style={
                                      {
                                        '--dance-dur': dur,
                                        '--dance-delay': delay,
                                      } as React.CSSProperties
                                    }
                                  >
                                    {avatarNode}
                                  </div>
                                </div>
                              </div>
                            )
                          }
                          return (
                            <div
                              key={p.id}
                              className={danceClass}
                              style={
                                {
                                  '--dance-dur': dur,
                                  '--dance-delay': delay,
                                } as React.CSSProperties
                              }
                            >
                              {avatarNode}
                            </div>
                          )
                        })}
                      </div>
                    </>
                  ) : view.lobbyLocked && (view.rsvps?.length ?? 0) > 0 ? (
                    <div
                      className={`mt-6 rounded-2xl border p-5 ${
                        theme.isDark
                          ? 'border-white/12 bg-white/5 text-[#F8FAFC]'
                          : 'border-[#E5E7EB] bg-[#FAF9F6] text-[#101828]'
                      }`}
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-extrabold">
                          Registered ahead of time ({view.rsvpCount ?? view.rsvps?.length ?? 0})
                        </p>
                        <span
                          className={`text-xs font-medium ${
                            theme.isDark ? 'text-[#CBD5E1]' : 'text-[#475467]'
                          }`}
                        >
                          Live waiting room opens at{' '}
                          {view.lobbyOpensAt ? formatShortTime(view.lobbyOpensAt) : '15 min before start'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(view.rsvps ?? []).map(r => (
                          <span
                            key={r.id}
                            className={`inline-flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-xs font-bold ${
                              theme.isDark
                                ? 'border-white/15 bg-[#181F3A] text-white'
                                : 'border-[#E4E7EC] bg-white text-[#101828]'
                            }`}
                          >
                            <PlayerAvatar avatarId={r.avatar as AvatarId} size="xs" />
                            <span>{r.name}</span>
                          </span>
                        ))}
                      </div>
                      <p
                        className={`mt-3 text-xs ${
                          theme.isDark ? 'text-[#94A3B8]' : 'text-[#667085]'
                        }`}
                      >
                        They can enter the live waiting room automatically 15 minutes before start, or whenever you click Open Lobby Early.
                      </p>
                    </div>
                  ) : (
                    <div
                      className={`mt-6 flex flex-1 items-center justify-center rounded-2xl border border-dashed px-4 py-14 text-center text-sm font-medium ${
                        theme.isDark
                          ? 'border-white/15 bg-white/5 text-[#8B97B8]'
                          : 'border-[#E5E7EB] bg-[#F7F7F5] text-[#667085]'
                      }`}
                    >
                      {view.lobbyLocked
                        ? 'Waiting room is currently locked for players. Anyone who reserves a spot via your link will appear here live.'
                        : 'Waiting for the first player to join…'}
                    </div>
                  )}

                  {/* Footer Strip: Reactions + Signature Player Count Pill + Start */}
                  <div className="mt-4 flex flex-col items-stretch gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
                      <div className="flex flex-wrap gap-1.5">
                        {FLAT_REACTIONS.map(r => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => sendReaction(r.id)}
                            aria-label={r.label}
                            className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform hover:scale-110 active:scale-95 ${
                              theme.isDark ? 'bg-white/10' : 'bg-[#F7F7F5]'
                            }`}
                            style={{ color: r.color }}
                          >
                            <FlatReactionIcon id={r.id} className="h-4 w-4" />
                          </button>
                        ))}
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold tabular-nums sm:hidden ${
                          theme.isDark
                            ? 'bg-white/10 text-[#F8FAFC]'
                            : 'bg-[#F1F2F6] text-[#101828]'
                        }`}
                      >
                        <FlatUsersIcon className="h-3.5 w-3.5 opacity-80" />
                        <span>
                          {playerCount} / {view.settings.maxPlayers ?? 1000}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`hidden items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold tabular-nums sm:inline-flex ${
                          theme.isDark
                            ? 'bg-white/10 text-[#F8FAFC]'
                            : 'bg-[#F1F2F6] text-[#101828]'
                        }`}
                      >
                        <FlatUsersIcon className="h-3.5 w-3.5 opacity-80" />
                        <span>
                          {playerCount} / {view.settings.maxPlayers ?? 1000}
                        </span>
                      </span>

                      {session.host && (
                        <button
                          type="button"
                          disabled={!playerCount || busy || Boolean(view.lobbyLocked)}
                          onClick={handleNext}
                          className={`btn-slide flex w-full items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-extrabold text-white transition-colors disabled:bg-[#D0D5DD] disabled:text-[#667085] sm:w-auto ${
                            theme.isDark
                              ? 'bg-[#196CFF] hover:bg-[#155EEF]'
                              : 'bg-[#1D2939] hover:bg-[#101828]'
                          }`}
                        >
                          <span>{busy ? 'Starting…' : 'Start quiz'}</span>
                          {!busy && playerCount > 0 && !view.lobbyLocked && (
                            <kbd className="hidden rounded bg-white/15 px-1.5 py-0.5 font-sans text-[10px] font-bold tracking-wide text-white/90 uppercase sm:inline-block">
                              Enter
                            </kbd>
                          )}
                          <span aria-hidden="true" className="btn-arrow">→</span>
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                {/* Host Room Settings — Mentimeter Inspector Card (hidden in fullscreen) */}
                {session.host && !isFullscreen && (() => {
                  const activeFormatLabel =
                    (view.settings.maxPlayers ?? 1000) === 2 && !view.settings.teamMode
                      ? '1v1'
                      : (view.settings.maxPlayers ?? 1000) === 4 && view.settings.teamMode
                        ? '2v2'
                        : (view.settings.maxPlayers ?? 1000) === 6 && view.settings.teamMode
                          ? '3v3'
                          : (view.settings.maxPlayers ?? 1000) === 8 && view.settings.teamMode
                            ? '4v4'
                            : view.settings.teamMode
                              ? `${view.settings.teamCount ?? 2} Teams`
                              : 'Open'
                  const trackCls = theme.isDark ? 'bg-white/10' : 'bg-[#F1F2F6]'
                  const segActiveCls = theme.isDark
                    ? 'bg-[#196CFF] text-white shadow-sm'
                    : 'bg-white text-[#101828] shadow-sm'
                  const segIdleCls = theme.isDark
                    ? 'text-[#CBD5E1] hover:text-white'
                    : 'text-[#475467] hover:text-[#101828]'
                  const dividerCls = theme.isDark ? 'border-white/12' : 'border-[#E5E7EB]'
                  const labelCls = theme.isDark ? 'text-[#94A3B8]' : 'text-[#667085]'
                  const capacityText =
                    (view.settings.maxPlayers ?? 1000) >= 1000
                      ? 'Up to 1,000 players'
                      : (view.settings.maxPlayers ?? 1000) === 2
                        ? '1v1 duel · 2 players'
                        : `${(view.settings.maxPlayers ?? 1000) / 2}v${(view.settings.maxPlayers ?? 1000) / 2} · ${view.settings.maxPlayers} players`

                  return (
                    <section
                      className={`overflow-hidden rounded-2xl border shadow-[0_14px_38px_-26px_rgba(16,24,40,0.2)] ${
                        theme.isDark
                          ? 'border-white/12 bg-[#11162B] text-[#F8FAFC]'
                          : 'border-[#E5E7EB] bg-white text-[#101828]'
                      }`}
                    >
                      {/* Card Header */}
                      <div className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6 sm:py-4 ${dividerCls}`}>
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              theme.isDark
                                ? 'bg-[#196CFF]/20 text-[#93C5FD]'
                                : 'bg-[#EEF4FF] text-[#196CFF]'
                            }`}
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={1.9}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="h-[18px] w-[18px]"
                              aria-hidden="true"
                            >
                              <circle cx="12" cy="12" r="3" />
                              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                            </svg>
                          </span>
                          <div>
                            <h2 className="text-[15px] font-bold tracking-[-0.015em]">
                              Room Settings
                            </h2>
                            <p className={`text-[11px] ${labelCls}`}>
                              Adjust rules, quiz topic, or theme before starting
                            </p>
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold tabular-nums ${
                            theme.isDark
                              ? 'bg-white/10 text-[#E2E8F0]'
                              : 'bg-[#F1F2F6] text-[#475467]'
                          }`}
                        >
                          {view.settings.seconds}s · {view.total}Q · {activeFormatLabel}
                        </span>
                      </div>

                      {/* Mentimeter 3-Tab Underline Bar */}
                      <div className={`no-scrollbar flex items-center gap-5 overflow-x-auto border-b px-4 whitespace-nowrap sm:gap-6 sm:px-6 ${dividerCls}`}>
                        {([
                          { id: 'settings', label: 'Settings' },
                          { id: 'content', label: 'Quiz & Topic' },
                          { id: 'themes', label: 'Themes' },
                        ] as const).map(tab => {
                          const active = lobbySettingsTab === tab.id
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setLobbySettingsTab(tab.id)}
                              className={`-mb-px border-b-2 py-3 text-xs font-bold transition-colors ${
                                active
                                  ? 'border-[#196CFF] text-[#196CFF]'
                                  : theme.isDark
                                    ? 'border-transparent text-[#CBD5E1] hover:text-white'
                                    : 'border-transparent text-[#475467] hover:text-[#101828]'
                              }`}
                            >
                              {tab.label}
                            </button>
                          )
                        })}
                      </div>

                      {/* Tab Body */}
                      {lobbySettingsTab === 'settings' && (
                        <div className={`grid grid-cols-1 md:grid-cols-2 md:divide-x ${dividerCls}`}>
                          {/* Left Column: Quiz competition & Audience */}
                          <div className="space-y-5 p-4 sm:p-6">
                            <p className={`text-[11px] font-bold tracking-[0.04em] uppercase ${labelCls}`}>
                              Quiz competition &amp; audience
                            </p>

                            {/* Time to answer */}
                            <div className="space-y-2">
                              <span className="block text-[13px] font-semibold">
                                Time to answer
                              </span>
                              <div className={`grid grid-cols-4 gap-0.5 rounded-lg p-1 ${trackCls}`}>
                                {([10, 15, 20, 30] as const).map(sec => (
                                  <button
                                    key={sec}
                                    type="button"
                                    aria-pressed={view.settings.seconds === sec}
                                    onClick={() => updateSettings({ seconds: sec })}
                                    className={`rounded-md py-1.5 text-xs font-bold tabular-nums transition-all ${
                                      view.settings.seconds === sec ? segActiveCls : segIdleCls
                                    }`}
                                  >
                                    {sec}s
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Match format */}
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[13px] font-semibold">Match format</span>
                                <span className={`text-[11px] tabular-nums ${labelCls}`}>
                                  {capacityText}
                                </span>
                              </div>
                              <div className={`grid grid-cols-5 gap-0.5 rounded-lg p-1 ${trackCls}`}>
                                {([
                                  { label: 'Open', maxPlayers: 1000, teamMode: false, teamCount: 2 },
                                  { label: '1v1', maxPlayers: 2, teamMode: false, teamCount: 2 },
                                  { label: '2v2', maxPlayers: 4, teamMode: true, teamCount: 2 },
                                  { label: '3v3', maxPlayers: 6, teamMode: true, teamCount: 2 },
                                  { label: '4v4', maxPlayers: 8, teamMode: true, teamCount: 2 },
                                ] as const).map(fmt => {
                                  const active =
                                    (view.settings.maxPlayers ?? 1000) === fmt.maxPlayers &&
                                    view.settings.teamMode === fmt.teamMode
                                  return (
                                    <button
                                      key={fmt.label}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() =>
                                        updateSettings({
                                          maxPlayers: fmt.maxPlayers,
                                          teamMode: fmt.teamMode,
                                          teamCount: fmt.teamCount,
                                        })
                                      }
                                      className={`rounded-md py-1.5 text-[11px] font-bold transition-all sm:text-xs ${
                                        active ? segActiveCls : segIdleCls
                                      }`}
                                    >
                                      {fmt.label}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>

                            {/* Team competition */}
                            <div className="space-y-2.5">
                              <MentimeterSwitch
                                checked={view.settings.teamMode}
                                onChange={next =>
                                  updateSettings({
                                    teamMode: next,
                                    ...(next ? { teamCount: view.settings.teamCount ?? 2 } : {}),
                                  })
                                }
                                label="Team competition"
                                description="Group players into balanced teams"
                                isDark={theme.isDark}
                              />
                              {view.settings.teamMode && (
                                <div
                                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 ${
                                    theme.isDark ? 'bg-white/5' : 'bg-[#FAF9F6]'
                                  }`}
                                >
                                  <span className={`text-xs font-medium ${labelCls}`}>
                                    Number of teams
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <div className={`grid w-28 grid-cols-3 gap-0.5 rounded-md p-0.5 ${trackCls}`}>
                                      {([2, 3, 4] as const).map(n => (
                                        <button
                                          key={n}
                                          type="button"
                                          aria-pressed={(view.settings.teamCount ?? 2) === n}
                                          onClick={() =>
                                            updateSettings({ teamMode: true, teamCount: n })
                                          }
                                          className={`rounded py-1 text-[11px] font-bold tabular-nums transition-all ${
                                            (view.settings.teamCount ?? 2) === n
                                              ? segActiveCls
                                              : segIdleCls
                                          }`}
                                        >
                                          {n}
                                        </button>
                                      ))}
                                    </div>
                                    <input
                                      type="number"
                                      min={2}
                                      max={12}
                                      aria-label="Custom team count"
                                      value={view.settings.teamCount ?? 2}
                                      onChange={e => {
                                        const n = parseInt(e.target.value, 10)
                                        if (!Number.isNaN(n)) {
                                          updateSettings({
                                            teamMode: true,
                                            teamCount: Math.max(2, Math.min(12, n)),
                                          })
                                        }
                                      }}
                                      className={`h-[28px] w-12 rounded-md border px-1 text-center text-[11px] font-bold tabular-nums focus:border-[#196CFF] focus:outline-none ${
                                        theme.isDark
                                          ? 'border-white/15 bg-white/10 text-white'
                                          : 'border-[#D0D5DD] bg-white text-[#101828]'
                                      }`}
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Right Column: Rules & pace switches */}
                          <div className={`space-y-4 border-t p-4 sm:p-6 md:border-t-0 ${dividerCls}`}>
                            <p className={`text-[11px] font-bold tracking-[0.04em] uppercase ${labelCls}`}>
                              Rules &amp; pace
                            </p>

                            <MentimeterSwitch
                              checked={view.settings.speedScoring}
                              onChange={next => updateSettings({ speedScoring: next })}
                              label="Faster answers get more points"
                              description={
                                view.settings.speedScoring
                                  ? 'Award 500–1,000 pts by speed'
                                  : 'Fixed 1,000 pts per correct answer'
                              }
                              isDark={theme.isDark}
                            />

                            <div className="space-y-2.5">
                              <MentimeterSwitch
                                checked={view.settings.showLeaderboard}
                                onChange={next => updateSettings({ showLeaderboard: next })}
                                label="Show leaderboard"
                                description={
                                  view.settings.showLeaderboard
                                    ? 'After every question'
                                    : 'Final podium only'
                                }
                                isDark={theme.isDark}
                              />
                              {view.settings.showLeaderboard && (
                                <div
                                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 ${
                                    theme.isDark ? 'bg-white/5' : 'bg-[#FAF9F6]'
                                  }`}
                                >
                                  <span className={`text-xs font-medium ${labelCls}`}>
                                    Leaderboard duration
                                  </span>
                                  <div className={`grid w-24 grid-cols-2 gap-0.5 rounded-md p-0.5 ${trackCls}`}>
                                    {([10, 15] as const).map(sec => (
                                      <button
                                        key={sec}
                                        type="button"
                                        aria-pressed={(view.settings.leaderboardSeconds ?? 10) === sec}
                                        onClick={() => updateSettings({ leaderboardSeconds: sec })}
                                        className={`rounded py-1 text-[11px] font-bold tabular-nums transition-all ${
                                          (view.settings.leaderboardSeconds ?? 10) === sec
                                            ? segActiveCls
                                            : segIdleCls
                                        }`}
                                      >
                                        {sec}s
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            <MentimeterSwitch
                              checked={view.settings.allowLateJoin}
                              onChange={next => updateSettings({ allowLateJoin: next })}
                              label="Allow late join"
                              description="Participants can join mid-session"
                              isDark={theme.isDark}
                            />

                            <MentimeterSwitch
                              checked={view.settings.autoAdvance ?? true}
                              onChange={next => updateSettings({ autoAdvance: next })}
                              label="Auto-advance slides"
                              description={
                                (view.settings.autoAdvance ?? true)
                                  ? 'Move automatically after reveal'
                                  : 'Presenter-paced manual control'
                              }
                              isDark={theme.isDark}
                            />

                            <MentimeterSwitch
                              checked={Boolean(view.settings.hideResults)}
                              onChange={next => updateSettings({ hideResults: next })}
                              label="Hide results until reveal"
                              description="Keep vote bars hidden during reveal"
                              isDark={theme.isDark}
                            />
                          </div>
                        </div>
                      )}

                      {lobbySettingsTab === 'content' && (
                        <div className="space-y-5 p-5 sm:p-6">
                          <div className="space-y-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className={`text-[11px] font-bold tracking-[0.04em] uppercase ${labelCls}`}>
                                Quiz mode &amp; topic
                              </p>
                              <button
                                type="button"
                                disabled={lobbyUpdatingQ}
                                onClick={() =>
                                  void handleLobbyUpdateQuestions(
                                    lobbyCountDraft
                                      ? parseInt(lobbyCountDraft, 10) || view.total
                                      : view.total,
                                    lobbyMode,
                                    lobbyCategory
                                  )
                                }
                                className="rounded-full bg-[#196CFF] px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#155EEF] disabled:opacity-50"
                              >
                                {lobbyUpdatingQ ? 'Updating…' : 'Apply Quiz'}
                              </button>
                            </div>

                            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                              <label htmlFor="lobby-mode-select" className="sr-only">
                                Quiz Mode
                              </label>
                              <div className="shrink-0">
                                <LobbyModeSelect
                                  id="lobby-mode-select"
                                  value={lobbyMode}
                                  options={LOBBY_MODES}
                                  disabled={lobbyUpdatingQ}
                                  isDark={theme.isDark}
                                  onChange={nextM => {
                                    setLobbyMode(nextM)
                                    const cats = getLobbyCategories(nextM)
                                    const nextCat = cats.some(c => c.value === lobbyCategory)
                                      ? lobbyCategory
                                      : cats[0].value
                                    setLobbyCategory(nextCat)
                                    void handleLobbyUpdateQuestions(undefined, nextM, nextCat)
                                  }}
                                />
                              </div>

                              <div className="flex flex-1 flex-wrap gap-1.5">
                                {getLobbyCategories(lobbyMode).map(cat => {
                                  const active = lobbyCategory === cat.value
                                  return (
                                    <button
                                      key={cat.value}
                                      type="button"
                                      disabled={lobbyUpdatingQ}
                                      onClick={() => {
                                        setLobbyCategory(cat.value)
                                        void handleLobbyUpdateQuestions(undefined, lobbyMode, cat.value)
                                      }}
                                      className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all disabled:opacity-50 ${
                                        active
                                          ? 'border-[#196CFF] bg-[#196CFF] text-white'
                                          : theme.isDark
                                            ? 'border-white/12 bg-white/5 text-[#CBD5E1] hover:border-white/30 hover:text-white'
                                            : 'border-[#E5E7EB] bg-white text-[#475467] hover:border-[#196CFF]/50 hover:text-[#101828]'
                                      }`}
                                    >
                                      {cat.label}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          </div>

                          <div className={`border-t pt-5 ${dividerCls}`}>
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <p className={`text-[11px] font-bold tracking-[0.04em] uppercase ${labelCls}`}>
                                Questions ({view.total} ready)
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 sm:max-w-md">
                              <div className={`grid flex-1 grid-cols-4 gap-0.5 rounded-lg p-1 ${trackCls}`}>
                                {([5, 10, 15, 20] as const).map(n => (
                                  <button
                                    key={n}
                                    type="button"
                                    disabled={lobbyUpdatingQ}
                                    onClick={() => void handleLobbyUpdateQuestions(n)}
                                    className={`rounded-md py-1.5 text-xs font-bold tabular-nums transition-all disabled:opacity-50 ${
                                      view.total === n ? segActiveCls : segIdleCls
                                    }`}
                                  >
                                    {n}
                                  </button>
                                ))}
                              </div>
                              <input
                                type="text"
                                inputMode="numeric"
                                aria-label="Custom question count"
                                value={lobbyCountDraft}
                                onChange={e =>
                                  setLobbyCountDraft(e.target.value.replace(/\D/g, '').slice(0, 2))
                                }
                                placeholder="1–50"
                                className={`h-[34px] w-14 rounded-lg border px-2 text-center text-xs font-bold tabular-nums focus:border-[#196CFF] focus:outline-none ${
                                  theme.isDark
                                    ? 'border-white/15 bg-white/10 text-white'
                                    : 'border-[#D0D5DD] bg-white text-[#101828]'
                                }`}
                              />
                              <button
                                type="button"
                                disabled={lobbyUpdatingQ || !lobbyCountDraft}
                                onClick={() => {
                                  const n = parseInt(lobbyCountDraft, 10)
                                  if (Number.isFinite(n) && n >= 1) {
                                    void handleLobbyUpdateQuestions(n)
                                  }
                                }}
                                className="rounded-lg bg-[#196CFF] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#155EEF] disabled:opacity-45"
                              >
                                {lobbyUpdatingQ ? '…' : 'Set'}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {lobbySettingsTab === 'themes' && (
                        <div className="p-5 sm:p-6">
                          <p className={`mb-3 text-[11px] font-bold tracking-[0.04em] uppercase ${labelCls}`}>
                            Presentation theme
                          </p>
                          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {PRESENTER_THEMES.map(t => {
                              const selected = (view.settings.theme ?? 'alabaster') === t.id
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() => updateSettings({ theme: t.id })}
                                  className={`overflow-hidden rounded-xl border text-left transition-all ${
                                    selected
                                      ? 'border-[#196CFF] ring-2 ring-[#196CFF]/25'
                                      : theme.isDark
                                        ? 'border-white/15 hover:border-white/35'
                                        : 'border-[#E5E7EB] hover:border-[#93C5FD]'
                                  }`}
                                >
                                  <div
                                    className="relative aspect-[16/10] w-full p-2.5"
                                    style={{ backgroundColor: t.bg }}
                                  >
                                    {selected && (
                                      <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#196CFF] text-white">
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
                                  <div
                                    className={`flex items-center justify-between px-2.5 py-2 ${
                                      theme.isDark ? 'bg-white/5 text-[#F8FAFC]' : 'bg-white text-[#101828]'
                                    }`}
                                  >
                                    <span className="text-xs font-bold">{t.label}</span>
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
                    </section>
                  )
                })()}

              </div>
            )}

            {/* PHASE 2: OPEN MENTIMETER 3-2-1 COUNTDOWN */}
            {view.phase === 'countdown' && view.question && (() => {
              const cVal = Math.max(1, Math.min(3, view.countdownLeft || 3))
              const cCirc = 2 * Math.PI * 82
              const cOffset = cCirc * (1 - cVal / 3)
              return (
                <section
                  className={`flex min-h-0 flex-1 flex-col items-center justify-center rounded-2xl border px-6 py-12 text-center sm:py-16 ${
                    theme.isDark
                      ? 'border-white/12 bg-[#11162B] text-[#F8FAFC]'
                      : 'border-[#E5E7EB] bg-white text-[#101828]'
                  }`}
                >
                  <p className="text-xs font-bold tracking-[0.14em] text-[#3B66F5] uppercase">
                    Question {view.q + 1} of {view.total}
                    {view.question.type && QUIZ_TYPE_LABELS[view.question.type]
                      ? ` · ${QUIZ_TYPE_LABELS[view.question.type]}`
                      : ''}
                  </p>
                  <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] sm:text-4xl">
                    {view.settings.speedScoring
                      ? 'Answer fast to get more points!'
                      : 'Get ready for the next question!'}
                  </h2>
                  <p
                    className={`mt-2 text-base font-bold sm:text-xl ${
                      theme.isDark ? 'text-[#CBD5E1]' : 'text-[#475467]'
                    }`}
                  >
                    Look at your phone!
                  </p>

                  <div className="relative my-8 flex h-48 w-48 items-center justify-center sm:h-52 sm:w-52">
                    <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200" aria-hidden="true">
                      <circle
                        cx="100"
                        cy="100"
                        r="82"
                        fill="none"
                        stroke={theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB'}
                        strokeWidth="10"
                      />
                      <circle
                        cx="100"
                        cy="100"
                        r="82"
                        fill="none"
                        stroke="#196CFF"
                        strokeWidth="10"
                        strokeLinecap="round"
                        strokeDasharray={cCirc.toFixed(1)}
                        strokeDashoffset={cOffset.toFixed(1)}
                        style={{ transition: 'stroke-dashoffset 0.72s cubic-bezier(0.22,1,0.36,1)' }}
                      />
                    </svg>
                    <span
                      key={cVal}
                      className="menti-count-morph absolute text-7xl font-extrabold tabular-nums"
                    >
                      {cVal}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold tabular-nums ${
                      theme.isDark
                        ? 'border-white/12 bg-white/8 text-[#CBD5E1]'
                        : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#475467]'
                    }`}
                  >
                    Question {view.q + 1} of {view.total} starting…
                  </span>

                  <p className="mt-3 max-w-lg text-sm font-semibold opacity-75 sm:text-base">
                    {view.question.prompt || 'Which Surah matches this clue?'}
                  </p>
                </section>
              )
            })()}

            {/* PHASE 3: OPEN MENTIMETER ACTIVE QUESTION */}
            {view.phase === 'question' && view.question && (() => {
              const qCirc = 2 * Math.PI * 44
              const qPct = Math.max(0, Math.min(1, view.left / Math.max(1, roundSeconds)))
              return (
                <section
                  className={`flex flex-col rounded-2xl border p-4 sm:p-8 ${
                    theme.isDark
                      ? 'border-white/12 bg-[#11162B] text-[#F8FAFC]'
                      : 'border-[#E5E7EB] bg-white text-[#101828]'
                  } ${isFullscreen ? 'min-h-0 flex-1 justify-between gap-4' : 'space-y-5 sm:space-y-6'}`}
                >
                  {/* Open Split: Left-aligned Prompt + Large Circular Clock */}
                  <div className="flex items-start justify-between gap-3 sm:gap-4">
                    <div className="min-w-0 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[11px] font-bold tracking-[0.14em] uppercase ${
                            theme.isDark ? 'text-[#8B97B8]' : 'text-[#667085]'
                          }`}
                        >
                          Question {view.q + 1} of {view.total}
                          {view.question.type && QUIZ_TYPE_LABELS[view.question.type]
                            ? ` · ${QUIZ_TYPE_LABELS[view.question.type]}`
                            : ''}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                            theme.isDark
                              ? 'bg-white/10 text-[#CBD5E1]'
                              : 'bg-[#F1F2F6] text-[#475467]'
                          }`}
                        >
                          {view.answered} / {playerCount} answered
                        </span>
                        {view.graceActive && (
                          <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#92400E] tabular-nums">
                            80%+ answered · Closing in {view.left}s
                          </span>
                        )}
                      </div>

                      <h1 className="mt-2 text-xl font-extrabold tracking-[-0.03em] sm:text-3xl">
                        {view.q + 1}. {view.question.prompt || 'Which Surah matches this clue?'}
                      </h1>

                      {session.host && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleExtendTimer}
                            disabled={busy}
                            className="rounded-full border border-[#FCD34D] bg-[#FEF3C7] px-3 py-1 text-[11px] font-bold text-[#92400E]"
                          >
                            +10s
                          </button>
                          <button
                            type="button"
                            onClick={handleEndTimer}
                            disabled={busy}
                            className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                              theme.isDark
                                ? 'border-white/20 bg-white/8 text-white hover:border-[#E85D75]'
                                : 'border-[#E5E7EB] bg-[#F7F7F5] text-[#101828] hover:border-[#E85D75]'
                            }`}
                          >
                            End Timer
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Large Mentimeter Circular Countdown Clock */}
                    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center sm:h-24 sm:w-24">
                      <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                        <circle
                          cx="50"
                          cy="50"
                          r="44"
                          fill={theme.isDark ? '#181F3A' : '#F7F7F5'}
                          stroke={theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB'}
                          strokeWidth="6"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="44"
                          fill="none"
                          stroke={view.left <= 5 ? '#E85D75' : '#3B66F5'}
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={qCirc.toFixed(1)}
                          strokeDashoffset={(qCirc * (1 - qPct)).toFixed(1)}
                          style={{ transition: 'stroke-dashoffset 0.9s linear, stroke 0.3s ease' }}
                        />
                      </svg>
                      <span
                        className={`absolute text-lg font-extrabold tabular-nums sm:text-3xl ${
                          view.left <= 5 ? 'text-[#E85D75]' : ''
                        }`}
                      >
                        {view.left}
                      </span>
                    </div>
                  </div>

                  {/* Open-Canvas Verse / Clues / Audio */}
                  <div className="flex flex-1 flex-col items-center justify-center text-center">
                    {view.question.clues && view.question.clues.length > 1 ? (
                      <div className="my-3 flex flex-wrap items-center justify-center gap-3">
                        {view.question.clues.map((ic, idx) => (
                          <span key={`${ic}-${idx}`} className="flex items-center gap-3">
                            <span
                              className={`flex h-14 w-14 items-center justify-center rounded-2xl text-[#3B66F5] sm:h-20 sm:w-20 ${
                                theme.isDark ? 'bg-[#181F3A]' : 'bg-[#F7F7F5]'
                              }`}
                            >
                              <FlatClueIcon clue={ic} className="h-7 w-7 sm:h-10 sm:w-10" />
                            </span>
                            {idx < view.question!.clues!.length - 1 && (
                              <span className="text-xl font-extrabold text-[#3B66F5]">+</span>
                            )}
                          </span>
                        ))}
                      </div>
                    ) : !view.question.arabic && !view.question.translation && !view.question.audioUrl ? (
                      <div className="my-3 flex justify-center">
                        <span
                          className={`flex h-20 w-20 items-center justify-center rounded-2xl text-[#3B66F5] sm:h-24 sm:w-24 ${
                            theme.isDark ? 'bg-[#181F3A]' : 'bg-[#F7F7F5]'
                          }`}
                        >
                          <FlatClueIcon clue={view.question.clue} className="h-11 w-11 sm:h-12 sm:w-12" />
                        </span>
                      </div>
                    ) : null}

                    {view.question.arabic && (
                      <p
                        dir="rtl"
                        className={`font-arabic mx-auto my-2 max-w-3xl leading-[1.8] ${
                          isFullscreen
                            ? 'max-h-[26vh] overflow-y-auto text-3xl sm:text-5xl'
                            : 'text-3xl sm:text-5xl'
                        }`}
                      >
                        {view.question.arabic}
                      </p>
                    )}

                    {view.question.translation && (
                      <p
                        className={`mx-auto mt-2 max-w-2xl text-sm leading-relaxed font-medium sm:text-lg ${
                          theme.isDark ? 'text-[#CBD5E1]' : 'text-[#475467]'
                        }`}
                      >
                        {view.question.translation}
                      </p>
                    )}

                    {/* Classroom-Synced Audio Guess */}
                    {view.question.audioUrl && (
                      <div className="mx-auto my-4 w-full max-w-md rounded-xl border border-[#BFDBFE] bg-[#EEF4FF] p-3.5 text-[#101828]">
                        {session.host || showPersonalAudio ? (
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[11px] font-bold tracking-wider text-[#3B66F5] uppercase">
                                {session.host ? 'Play Recitation for the Room' : 'Recitation Audio'}
                              </p>
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                                  audioStatus === 'playing'
                                    ? 'bg-[#3B66F5] text-white'
                                    : audioStatus === 'ready'
                                      ? 'bg-[#D1FAE5] text-[#047857]'
                                      : audioStatus === 'error'
                                        ? 'bg-[#FFE4DE] text-[#B42318]'
                                        : 'bg-[#FEF3C7] text-[#92400E]'
                                }`}
                              >
                                {audioStatus === 'playing'
                                  ? 'Playing'
                                  : audioStatus === 'ready'
                                    ? 'Ready'
                                    : audioStatus === 'error'
                                      ? 'Tap Play to retry'
                                      : 'Loading audio…'}
                              </span>
                            </div>
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleToggleRecitation('toggle')}
                                className="btn-slide rounded-full bg-[#3B66F5] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#2E55DC]"
                              >
                                {audioStatus === 'playing' ? 'Pause Recitation' : 'Play Recitation'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleRecitation('replay')}
                                className="btn-slide rounded-full border border-[#BFDBFE] bg-white px-3.5 py-2 text-xs font-bold text-[#3B66F5] hover:bg-[#DBEAFE]"
                              >
                                Replay
                              </button>
                            </div>
                            <audio
                              ref={audioElRef}
                              controls
                              src={view.question.audioUrl}
                              preload="auto"
                              onCanPlay={() => setAudioStatus(prev => (prev === 'playing' ? 'playing' : 'ready'))}
                              onLoadedData={() => setAudioStatus(prev => (prev === 'playing' ? 'playing' : 'ready'))}
                              onPlaying={() => setAudioStatus('playing')}
                              onPause={() => setAudioStatus('ready')}
                              onEnded={() => setAudioStatus('ready')}
                              onWaiting={() => setAudioStatus('loading')}
                              onError={() => setAudioStatus('error')}
                              className="h-9 w-full"
                            />
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-2 py-1">
                            <p className="text-xs font-bold text-[#1E3A8A]">
                              Listen to the recitation on the host screen
                            </p>
                            <button
                              type="button"
                              onClick={() => setShowPersonalAudio(true)}
                              className="rounded-full border border-[#BFDBFE] bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#3B66F5] hover:bg-[#DBEAFE]"
                            >
                              Playing remotely? Listen on my device
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {view.question.hint && (
                      <div
                        className={`mx-auto mt-3 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold ${
                          theme.isDark
                            ? 'border-[#F4A62A]/35 bg-[#F4A62A]/15 text-[#FCD34D]'
                            : 'border-[#F4A62A]/40 bg-[#FEF6E6] text-[#8A5300]'
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                        <span>Hint: {view.question.hint}</span>
                      </div>
                    )}

                    {picked !== null && Boolean(session.id) && (
                      <div className="mt-3">
                        <span className="inline-flex rounded-full bg-[#00A88F]/15 px-4 py-1 text-xs font-bold text-[#00A88F]">
                          Answer locked in — waiting for reveal
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Type-Answer Input OR Clean Mentimeter Option Bars */}
                  {isTypeAnswer ? (
                    session.host && !session.id ? (
                      <div
                        className={`rounded-xl px-5 py-4 text-center text-sm font-bold ${
                          theme.isDark ? 'bg-[#181F3A] text-[#CBD5E1]' : 'bg-[#F7F7F5] text-[#475467]'
                        }`}
                      >
                        Players are typing their Surah answer…
                      </div>
                    ) : (
                      (() => {
                        const qNorm = normalizeTypedAnswer(typedInput)
                        const rawTrim = typedInput.trim()
                        const showSuggestions =
                          picked === null && (qNorm.length >= 2 || /^\d+$/.test(rawTrim))
                        const suggestions = showSuggestions
                          ? SURAHS.filter(item => {
                              if (/^\d+$/.test(rawTrim)) {
                                return String(item.number).startsWith(rawTrim)
                              }
                              return (
                                normalizeTypedAnswer(item.name).includes(qNorm) ||
                                normalizeTypedAnswer(item.english).includes(qNorm) ||
                                String(item.number) === qNorm
                              )
                            }).slice(0, 5)
                          : []
                        return (
                          <div className="mx-auto w-full max-w-xl space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/70 px-3.5 py-2 text-[11px] text-[#312E81]">
                              <span className="font-semibold">
                                Type the Surah name (e.g. <strong>Al-Fil</strong> or <strong>Fil</strong>), meaning (<strong>The Elephant</strong>), or number (<strong>105</strong>).
                              </span>
                              <span className="shrink-0 rounded-full border border-[#C7D2FE] bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#4F46E5]">
                                Spelling-flexible
                              </span>
                            </div>
                            <form
                              onSubmit={handleTypedSubmit}
                              className="flex w-full flex-col gap-2.5 sm:flex-row"
                            >
                              <input
                                value={typedInput}
                                disabled={picked !== null}
                                onChange={e => setTypedInput(e.target.value)}
                                autoComplete="off"
                                placeholder="Start typing Surah name, meaning, or #"
                                className="flex-1 rounded-xl border-2 border-[#3B66F5] bg-white px-4 py-3.5 text-base font-bold text-[#101828] focus:outline-none disabled:bg-[#F2F4F7]"
                              />
                              <button
                                type="submit"
                                disabled={picked !== null || !typedInput.trim()}
                                className="btn-slide rounded-xl bg-[#3B66F5] px-6 py-3.5 text-sm font-extrabold text-white disabled:opacity-50"
                              >
                                {picked !== null ? 'Locked' : 'Lock Answer'}
                              </button>
                            </form>
                            {suggestions.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="mr-1 text-[10px] font-bold tracking-wider text-[#667085] uppercase">
                                  Tap to fill:
                                </span>
                                {suggestions.map(item => (
                                  <button
                                    key={item.number}
                                    type="button"
                                    onClick={() => setTypedInput(item.name)}
                                    className="rounded-lg border border-[#C7D2FE] bg-white px-2.5 py-1 text-xs font-bold text-[#101828] transition-colors hover:border-[#3B66F5] hover:bg-[#EEF2FF]"
                                  >
                                    {item.name}
                                    <span className="ml-1 font-medium text-[#667085]">
                                      · {item.english} (#{item.number})
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })()
                    )
                  ) : (() => {
                    const hasLongOption = view.question.options.some(o => o.length > 22)
                    const useWideGrid = hasLongOption || view.question.options.length < 4
                    return (
                      <div
                        className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${
                          useWideGrid ? '' : 'lg:grid-cols-4'
                        }`}
                      >
                        {view.question.options.map((opt, i) => {
                          const st = OPTION_STYLES[i] ?? OPTION_STYLES[0]
                          const isPicked = picked === i
                          const isMarigold = st.hex === '#F4A62A'
                          return (
                            <button
                              key={opt}
                              type="button"
                              aria-pressed={isPicked}
                              disabled={!session.id || picked !== null}
                              onClick={() => handleAnswer(i)}
                              className={`flex w-full justify-between gap-3 rounded-xl border px-4 text-left transition-all hover:-translate-y-0.5 disabled:cursor-default disabled:hover:translate-y-0 ${
                                hasLongOption ? 'items-start' : 'items-center'
                              } ${
                                isFullscreen ? 'py-3.5' : 'py-4 sm:py-5'
                              } ${
                                isPicked
                                  ? isMarigold
                                    ? 'border-transparent text-[#101828] shadow-md'
                                    : 'border-transparent text-white shadow-md'
                                  : theme.isDark
                                    ? 'border-white/12 bg-[#181F3A] text-[#F8FAFC] hover:bg-[#222C50]'
                                    : 'border-[#E5E7EB] bg-white text-[#101828] hover:bg-[#F8FAFC]'
                              }`}
                              style={isPicked ? { backgroundColor: st.hex } : undefined}
                            >
                              <div
                                className={`flex min-w-0 gap-3 ${
                                  hasLongOption ? 'items-start' : 'items-center'
                                }`}
                              >
                                <span
                                  className={`h-3.5 w-3.5 shrink-0 rounded-full ${
                                    hasLongOption ? 'mt-1.5' : ''
                                  }`}
                                  style={{
                                    backgroundColor: isPicked
                                      ? isMarigold
                                        ? '#101828'
                                        : '#FFFFFF'
                                      : st.hex,
                                  }}
                                />
                                <span className="break-words whitespace-normal text-sm leading-snug font-bold sm:text-base">
                                  <ArabicAwareText text={opt} />
                                </span>
                              </div>
                              {isPicked && (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-[#101828] shadow-sm">
                                  <FlatCheckIcon className="h-3 w-3" />
                                  Locked
                                </span>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    )
                  })()}

                  {/* Player Reactions + Live Personal Score Pill */}
                  {Boolean(session.id) && (() => {
                    const myIdx = view.board.findIndex(p => p.id === session.id)
                    const myEntry = myIdx >= 0 ? view.board[myIdx] : null
                    return (
                      <div
                        className={`flex flex-wrap items-center justify-between gap-2 border-t pt-3 ${
                          theme.isDark ? 'border-white/12' : 'border-[#E5E7EB]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5" role="group" aria-label="Send reaction">
                          {FLAT_REACTIONS.map(r => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => sendReaction(r.id)}
                              aria-label={r.label}
                              className={`flex h-9 w-9 items-center justify-center rounded-full border transition-transform hover:scale-110 active:scale-95 ${
                                theme.isDark
                                  ? 'border-white/12 bg-white/8'
                                  : 'border-[#E5E7EB] bg-white hover:bg-[#F8FAFC]'
                              }`}
                              style={{ color: r.color }}
                            >
                              <FlatReactionIcon id={r.id} className="h-4 w-4" />
                            </button>
                          ))}
                        </div>
                        {myEntry && (
                          <div
                            className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-bold tabular-nums ${
                              theme.isDark
                                ? 'bg-white/10 text-[#F8FAFC]'
                                : 'bg-[#1D2939] text-white'
                            }`}
                          >
                            {myEntry.score.toLocaleString()} pts · #{myIdx + 1}
                          </div>
                        )}
                      </div>
                    )
                  })()}
                </section>
              )
            })()}

            {/* PHASE 4: ICONIC MENTIMETER ANSWER REVEAL */}
            {view.phase === 'reveal' && view.question && (
              <section
                className={`flex flex-col rounded-2xl border p-4 sm:p-8 ${
                  theme.isDark
                    ? 'border-white/12 bg-[#11162B] text-[#F8FAFC]'
                    : 'border-[#E5E7EB] bg-white text-[#101828]'
                } ${isFullscreen ? 'min-h-0 flex-1 justify-between gap-4' : 'space-y-5 sm:space-y-6'}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`text-[11px] font-bold tracking-[0.14em] uppercase ${
                          theme.isDark ? 'text-[#8B97B8]' : 'text-[#667085]'
                        }`}
                      >
                        Question {view.q + 1} of {view.total} · Results · {totalVotes}{' '}
                        {totalVotes === 1 ? 'response' : 'responses'}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          theme.isDark
                            ? 'border-[#00A88F]/35 bg-[#00A88F]/20 text-[#5EEAD4]'
                            : 'border-[#00A88F]/35 bg-[#00A88F]/12 text-[#007A67]'
                        }`}
                      >
                        <FlatCheckIcon className="h-3 w-3" />
                        Correct Answer Revealed
                      </span>
                    </div>
                    <h1 className="mt-1.5 text-xl font-extrabold tracking-[-0.03em] sm:text-3xl">
                      {view.question.prompt || 'Correct Answer'}
                    </h1>
                  </div>

                  {!session.host && view.myRound && (
                    <div
                      className={`rounded-full px-4 py-1.5 text-xs font-extrabold tabular-nums sm:text-sm ${
                        view.myRound.correct
                          ? 'bg-[#00A88F] text-white'
                          : theme.isDark
                            ? 'bg-white/10 text-[#CBD5E1]'
                            : 'bg-[#F1F2F6] text-[#475467]'
                      }`}
                    >
                      {view.myRound.correct
                        ? `Correct · +${view.myRound.points} pts`
                        : view.myRound.choice === null
                          ? 'Time Up · +0'
                          : 'Not This Time · +0'}
                    </div>
                  )}
                </div>

                {/* Iconic Hairline-Baseline Vertical Columns */}
                {!view.settings.hideResults ? (
                  <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-end pt-4 pb-2">
                    {(() => {
                      const labels = isTypeAnswer
                        ? ['Correct', 'Incorrect']
                        : view.question.options
                      const colsClass =
                        labels.length === 2 ? 'grid-cols-2' : 'grid-cols-4'
                      const hasLongRevealOption = labels.some(l => l.length > 20)
                      const letters = ['A', 'B', 'C', 'D']
                      return (
                        <>
                          <div
                            className={`grid items-end gap-2 px-1 sm:gap-8 sm:px-6 ${colsClass} ${
                              isFullscreen ? 'h-44 sm:h-60' : 'h-48 sm:h-64'
                            }`}
                          >
                            {labels.map((opt, i) => {
                              const st = OPTION_STYLES[i] ?? OPTION_STYLES[0]
                              const count = view.question?.counts?.[i] ?? 0
                              const maxCount = Math.max(1, ...(view.question?.counts ?? [1]))
                              const barPct =
                                count > 0 ? Math.max(12, Math.round((count / maxCount) * 82)) : 4
                              const isCorrect = isTypeAnswer
                                ? i === 0
                                : view.question?.answer === i
                              return (
                                <div
                                  key={opt}
                                  className="flex h-full flex-col items-center justify-end gap-1.5 sm:gap-2"
                                >
                                  {isCorrect ? (
                                    <span className="menti-badge-pop flex h-6 w-6 items-center justify-center rounded-full bg-[#00A88F] text-white shadow-sm sm:h-8 sm:w-8">
                                      <FlatCheckIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                    </span>
                                  ) : (
                                    <span
                                      className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E85D75]/30 bg-[#E85D75]/15 text-[#E85D75] sm:h-8 sm:w-8"
                                      aria-label="Incorrect"
                                    >
                                      <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth={2.5}
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className="h-3 w-3 sm:h-3.5 sm:w-3.5"
                                        aria-hidden="true"
                                      >
                                        <line x1="18" y1="6" x2="6" y2="18" />
                                        <line x1="6" y1="6" x2="18" y2="18" />
                                      </svg>
                                    </span>
                                  )}
                                  <span
                                    className={`text-lg font-extrabold tabular-nums sm:text-3xl ${
                                      isCorrect ? '' : 'opacity-40'
                                    }`}
                                  >
                                    {count}
                                  </span>
                                  <div
                                    className={`bar-vertical-animate w-full rounded-t-md transition-opacity duration-500 ${
                                      isCorrect ? '' : 'opacity-30'
                                    }`}
                                    style={{
                                      height: barsReady ? `${barPct}%` : '4%',
                                      backgroundColor: isCorrect ? '#00A88F' : st.hex,
                                    }}
                                  />
                                </div>
                              )
                            })}
                          </div>

                          <div
                            className="h-[2px] w-full"
                            style={{
                              backgroundColor: theme.isDark
                                ? 'rgba(255,255,255,0.14)'
                                : '#E5E7EB',
                            }}
                          />

                          {/* Mobile compact letter pills when options are long */}
                          {hasLongRevealOption && (
                            <>
                              <div className={`mt-2.5 grid gap-2 px-1 text-center sm:hidden ${colsClass}`}>
                                {labels.map((opt, i) => {
                                  const st = OPTION_STYLES[i] ?? OPTION_STYLES[0]
                                  const count = view.question?.counts?.[i] ?? 0
                                  const pct =
                                    totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0
                                  const isCorrect = isTypeAnswer
                                    ? i === 0
                                    : view.question?.answer === i
                                  return (
                                    <div key={`ml-${opt}`} className="flex flex-col items-center gap-0.5">
                                      <span
                                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                                        style={{
                                          backgroundColor: isCorrect ? '#00A88F' : st.hex,
                                          opacity: isCorrect ? 1 : 0.75,
                                        }}
                                      >
                                        {letters[i] ?? i + 1}
                                      </span>
                                      <span className="text-[11px] font-semibold opacity-65 tabular-nums">
                                        {pct}%
                                      </span>
                                    </div>
                                  )
                                })}
                              </div>
                              <div className="mt-3 space-y-1.5 sm:hidden">
                                {labels.map((opt, i) => {
                                  const st = OPTION_STYLES[i] ?? OPTION_STYLES[0]
                                  const count = view.question?.counts?.[i] ?? 0
                                  const pct =
                                    totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0
                                  const isCorrect = isTypeAnswer
                                    ? i === 0
                                    : view.question?.answer === i
                                  return (
                                    <div
                                      key={`leg-${opt}`}
                                      className={`flex items-start justify-between gap-2.5 rounded-xl border px-3 py-2 text-xs ${
                                        isCorrect
                                          ? 'border-[#00A88F] bg-[#00A88F]/10'
                                          : theme.isDark
                                            ? 'border-white/10 bg-white/5'
                                            : 'border-[#E5E7EB] bg-[#FAF9F6]'
                                      }`}
                                    >
                                      <div className="flex min-w-0 items-start gap-2">
                                        <span
                                          className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold text-white"
                                          style={{ backgroundColor: isCorrect ? '#00A88F' : st.hex }}
                                        >
                                          {letters[i] ?? i + 1}
                                        </span>
                                        <span
                                          className={`break-words whitespace-normal font-bold leading-snug ${
                                            isCorrect ? 'text-[#00A88F]' : ''
                                          }`}
                                        >
                                          <ArabicAwareText text={opt} />
                                        </span>
                                      </div>
                                      <span className="shrink-0 font-bold opacity-75 tabular-nums">
                                        {count} · {pct}%
                                      </span>
                                    </div>
                                  )
                                })}
                              </div>
                            </>
                          )}

                          <div
                            className={`mt-3 gap-2 px-1 text-center sm:gap-8 sm:px-6 ${colsClass} ${
                              hasLongRevealOption ? 'hidden sm:grid' : 'grid'
                            }`}
                          >
                            {labels.map((opt, i) => {
                              const count = view.question?.counts?.[i] ?? 0
                              const pct =
                                totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0
                              const isCorrect = isTypeAnswer
                                ? i === 0
                                : view.question?.answer === i
                              return (
                                <div key={opt} className="min-w-0">
                                  <p
                                    className={`break-words whitespace-normal text-[11px] leading-tight font-bold sm:text-sm sm:leading-snug ${
                                      isCorrect ? 'text-[#00A88F]' : 'opacity-50'
                                    }`}
                                  >
                                    <ArabicAwareText text={opt} />
                                  </p>
                                  <p className="mt-0.5 text-[11px] font-semibold opacity-55 tabular-nums">
                                    {pct}%
                                  </p>
                                </div>
                              )
                            })}
                          </div>
                        </>
                      )
                    })()}
                  </div>
                ) : (
                  <div className="my-8 text-center">
                    <p className="text-xs font-bold tracking-wider text-[#00A88F] uppercase">
                      Correct Answer
                    </p>
                    <p className="mt-1 text-3xl font-extrabold sm:text-4xl">
                      {view.question.answer !== null ? (
                        <ArabicAwareText text={view.question.options[view.question.answer]} />
                      ) : (
                        ''
                      )}
                    </p>
                  </div>
                )}

                {view.question.context && (
                  <div
                    className={`mx-auto flex max-w-2xl items-start gap-3 rounded-2xl border px-4 py-3 text-left text-xs leading-relaxed sm:text-sm ${
                      theme.isDark
                        ? 'border-white/12 bg-[#181F3A] text-[#CBD5E1]'
                        : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#475467]'
                    }`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#00A88F]"
                      aria-hidden="true"
                    >
                      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                    </svg>
                    <p>
                      <strong className="text-[#00A88F]">
                        {view.question.answer !== null ? (
                          <>
                            <ArabicAwareText text={view.question.options[view.question.answer]} />
                            {': '}
                          </>
                        ) : (
                          'Insight: '
                        )}
                      </strong>
                      <ArabicAwareText text={view.question.context} />
                    </p>
                  </div>
                )}

                {/* Understated Controls Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {FLAT_REACTIONS.map(r => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => sendReaction(r.id)}
                        className={`flex h-8 w-8 items-center justify-center rounded-full transition-transform hover:scale-110 ${
                          theme.isDark ? 'bg-white/10' : 'bg-[#F7F7F5]'
                        }`}
                        style={{ color: r.color }}
                      >
                        <FlatReactionIcon id={r.id} className="h-4 w-4" />
                      </button>
                    ))}
                  </div>

                  {view.settings.autoAdvance !== false && autoCountdown !== null && (
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold tabular-nums ${
                        theme.isDark
                          ? 'bg-[#3B66F5]/20 text-[#93C5FD]'
                          : 'bg-[#EEF4FF] text-[#3B66F5]'
                      }`}
                    >
                      {autoPaused
                        ? 'Auto-advance paused'
                        : `${
                            view.q + 1 >= view.total
                              ? 'Winners'
                              : view.settings.showLeaderboard
                                ? 'Leaderboard'
                                : 'Next question'
                          } in ${autoCountdown}s`}
                    </span>
                  )}

                  {session.host && (
                    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:gap-2">
                      {view.settings.autoAdvance !== false && (
                        <button
                          type="button"
                          onClick={() => setAutoPaused(p => !p)}
                          className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                            theme.isDark
                              ? 'bg-white/10 text-white'
                              : 'bg-[#EEF4FF] text-[#3B66F5]'
                          }`}
                        >
                          {autoPaused ? 'Resume' : 'Pause'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handlePrev}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-bold ${
                          theme.isDark
                            ? 'border-white/15 bg-white/8 text-white'
                            : 'border-[#E5E7EB] bg-white text-[#101828]'
                        }`}
                      >
                        ← Prev
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleNext}
                        className="btn-slide flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#3B66F5] px-5 py-1.5 text-xs font-extrabold text-white sm:flex-none sm:text-sm"
                      >
                        <span>
                          {view.q + 1 >= view.total
                            ? 'See Winners'
                            : view.settings.showLeaderboard
                              ? 'Leaderboard'
                              : 'Next Question'}
                        </span>
                        <span aria-hidden="true" className="btn-arrow">→</span>
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* PHASE 5: COMPACT PERIOD LEADERBOARD */}
            {view.phase === 'leaderboard' && (
              <section
                className={`flex flex-col ${isFullscreen ? 'min-h-0 flex-1 gap-3' : 'space-y-4'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold tracking-[0.14em] text-[#196CFF] uppercase">
                      Standings · After Q{view.q + 1} of {view.total}
                    </p>
                    <h1
                      className={`font-extrabold tracking-[-0.03em] ${
                        isFullscreen ? 'text-2xl sm:text-3xl' : 'text-2xl sm:text-4xl'
                      }`}
                    >
                      Leaderboard
                    </h1>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:gap-2">
                    {view.settings.autoAdvance !== false && autoCountdown !== null && (
                      <span className="inline-flex items-center rounded-full border border-[#BFDBFE] bg-[#EEF4FF] px-3 py-1.5 text-[11px] font-extrabold text-[#196CFF] tabular-nums">
                        {autoPaused ? 'Paused' : `Next question in ${autoCountdown}s`}
                      </span>
                    )}
                    {session.host && (
                      <>
                        {view.settings.autoAdvance !== false && (
                          <button
                            type="button"
                            onClick={() => setAutoPaused(p => !p)}
                            className="rounded-xl border border-[#BFDBFE] bg-[#EEF4FF] px-3 py-2 text-xs font-bold text-[#196CFF]"
                          >
                            {autoPaused ? 'Resume' : 'Pause'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handlePrev}
                          className="rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-bold text-[#101828] sm:px-4 sm:text-sm"
                        >
                          ← Prev
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleNext}
                          className="btn-slide flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#196CFF] px-4 py-2 text-xs font-extrabold text-white sm:flex-none sm:px-5 sm:text-sm"
                        >
                          <span>Next Question</span>
                          <span aria-hidden="true" className="btn-arrow">→</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <MentimeterLeaderboard
                  board={view.board}
                  fastestId={view.fastestId}
                  myId={session.id}
                  teamMode={view.settings.teamMode}
                  teamBoard={view.teamBoard}
                  compact={isFullscreen}
                  isDark={theme.isDark}
                  roundIndex={view.q}
                  totalRounds={view.total}
                />
              </section>
            )}

            {/* PHASE 6: MENTIMETER 3-BEAT WINNER REVEAL */}
            {view.phase === 'finished' && (
              <div className="space-y-5">
                <MentimeterWinners
                  code={rawCode}
                  title={view.title ?? 'Surah Quiz'}
                  totalQuestions={view.total}
                  board={view.board}
                  teamMode={view.settings.teamMode}
                  teamBoard={view.teamBoard}
                  roomStats={view.roomStats}
                  missedQuestions={view.missedQuestions ?? undefined}
                  myId={session.id}
                  isHost={Boolean(session.host)}
                  fullscreen={isFullscreen}
                  theme={theme}
                  busy={busy}
                  onPlayAgain={handlePlayAgain}
                  onHostNew={handleHostNew}
                />
              </div>
            )}
          </div>
        )}
      </main>

      {/* Floating Room Chat anchored directly to viewport (outside transformed stage container) */}
      {!notFound &&
        session &&
        view &&
        !isFullscreen &&
        (view.phase === 'lobby' || view.phase === 'finished') && (
          <RoomChat
            code={rawCode}
            messages={view.chat ?? []}
            hostToken={session.host}
            playerId={session.id}
            senderName={session.name || (session.host ? 'Host' : undefined)}
            onMessageSent={fetchState}
            isDark={theme.isDark}
          />
        )}

      {!isFullscreen && <Footer />}
    </div>
  )
}

export default function PlayRoomPage() {
  return (
    <Suspense fallback={<BrandLoader label="Loading room…" />}>
      <PlayRoomInner />
    </Suspense>
  )
}
