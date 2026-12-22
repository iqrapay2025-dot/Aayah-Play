'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { AvatarId, AvatarPicker, PlayerAvatar, getRandomAvatar } from '@/components/Avatars'
import { ConfettiBurst } from '@/components/ConfettiBurst'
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
import { MentimeterLeaderboard } from '@/components/MentimeterLeaderboard'
import { Navbar } from '@/components/Navbar'
import {
  RoomSession,
  TEAMS,
  TeamId,
  clearSession,
  formatRoomCode,
  readSession,
  writeSession,
} from '@/lib/game/session'
import { QUIZ_TYPE_LABELS, QuizType } from '@/lib/game/surahs'
import {
  playFanfare,
  playLockIn,
  playReveal,
  playTick,
  readSoundPref,
  writeSoundPref,
} from '@/lib/game/sound'

type Phase = 'lobby' | 'question' | 'reveal' | 'leaderboard' | 'finished'

type RoomSettings = {
  seconds: 10 | 15 | 20 | 30
  speedScoring: boolean
  showLeaderboard: boolean
  teamMode: boolean
  teamCount?: 2 | 3 | 4
  allowLateJoin: boolean
}

type TeamBoardEntry = {
  id: TeamId
  label: string
  color: string
  soft: string
  text: string
  score: number
  members: number
}

type ReactionItem = {
  id: string
  emoji: string
  at: number
}

type BoardEntry = {
  id: string
  name: string
  avatar: string
  team?: TeamId | null
  score: number
  prevScore: number
  delta: number
}

type GameState = {
  title?: string
  q: number
  phase: Phase
  total: number
  left: number
  answered: number
  settings: RoomSettings
  reactions: ReactionItem[]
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
  } | null
  myRound: {
    choice: number | null
    points: number
    correct: boolean
  } | null
  fastestId?: string | null
  board: BoardEntry[]
  teamBoard?: TeamBoardEntry[]
}

const DANCE_CLASSES = ['dance-hop', 'dance-sway', 'dance-orbit', 'dance-bounce']

function getDanceSpot(index: number, total: number): { left: string; top: string } {
  const cols = total <= 2 ? 2 : total <= 6 ? 3 : 4
  const rows = Math.max(1, Math.ceil(total / cols))
  const col = index % cols
  const row = Math.floor(index / cols)
  const cellW = 100 / cols
  const cellH = 100 / rows
  const jitterX = (((index * 37) % 15) - 7)
  const jitterY = (((index * 53) % 13) - 6)
  return {
    left: `${Math.max(10, Math.min(86, col * cellW + cellW / 2 + jitterX))}%`,
    top: `${Math.max(16, Math.min(82, row * cellH + cellH / 2 + jitterY))}%`,
  }
}

const OPTION_STYLES = [
  { letter: 'A', badge: 'bg-[#196CFF] text-white', bar: 'bg-[#196CFF]' },
  { letter: 'B', badge: 'bg-[#FF5A5F] text-white', bar: 'bg-[#FF5A5F]' },
  { letter: 'C', badge: 'bg-[#0F9D7A] text-white', bar: 'bg-[#0F9D7A]' },
  { letter: 'D', badge: 'bg-[#F5A623] text-[#101828]', bar: 'bg-[#F5A623]' },
]

export default function PlayRoomPage() {
  const params = useParams<{ code: string }>()
  const router = useRouter()
  const rawCode = String(params?.code ?? '').replace(/\D/g, '').slice(0, 6)

  const [session, setSession] = useState<RoomSession | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [s, setS] = useState<GameState | null>(null)
  const [rendered, setRendered] = useState<GameState | null>(null)
  const [exiting, setExiting] = useState(false)
  const [notFound, setNotFound] = useState(false)

  const [joinName, setJoinName] = useState('')
  const [joinAvatar, setJoinAvatar] = useState<AvatarId>('crescent')
  const [joinTeam, setJoinTeam] = useState<TeamId | ''>('')

  const [qr, setQr] = useState('')
  const [picked, setPicked] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState<'link' | 'code' | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [soundOn, setSoundOn] = useState(true)
  const [showQrModal, setShowQrModal] = useState(false)
  const [barsReady, setBarsReady] = useState(false)

  const activeStageKeyRef = useRef<string>('')
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastTickRef = useRef<number>(-1)
  const lastChimeKeyRef = useRef<string>('')

  useEffect(() => {
    setJoinAvatar(getRandomAvatar())
    setSoundOn(readSoundPref())
    if (rawCode) {
      const saved = readSession(rawCode)
      if (saved) setSession(saved)
    }
    setHydrated(true)
  }, [rawCode])

  const toggleSound = () => {
    setSoundOn(prev => {
      const next = !prev
      writeSoundPref(next)
      return next
    })
  }

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  useEffect(() => {
    if (!session?.host || !rawCode) return
    let alive = true
    QRCode.toDataURL(`${window.location.origin}/play/${rawCode}`, {
      width: 440,
      margin: 1,
      color: { dark: '#101828', light: '#FFFFFF' },
    })
      .then(url => {
        if (alive) setQr(url)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [session?.host, rawCode])

  const fetchState = useCallback(async () => {
    if (!rawCode) return
    const query = new URLSearchParams({ code: rawCode })
    if (session?.id) query.set('playerId', session.id)
    try {
      const res = await fetch(`/api/game?${query.toString()}`, { cache: 'no-store' })
      if (res.status === 404) {
        setNotFound(true)
        return
      }
      if (res.ok) {
        const data = (await res.json()) as GameState
        setNotFound(false)
        setS(data)
      }
    } catch {
      // Transient polling errors ignored
    }
  }, [rawCode, session?.id])

  useEffect(() => {
    if (!hydrated || !rawCode) return
    fetchState()
    const interval = setInterval(fetchState, 1200)
    return () => clearInterval(interval)
  }, [hydrated, rawCode, fetchState])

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
    }, 190)
  }, [s])

  useEffect(() => {
    return () => {
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (rendered?.phase === 'question') {
      setPicked(rendered.myRound?.choice ?? null)
    }
  }, [rendered?.phase, rendered?.q, rendered?.myRound?.choice])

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
    if (!soundOn || !rendered) return
    if (rendered.phase === 'question' && rendered.left > 0 && rendered.left <= 5) {
      if (lastTickRef.current !== rendered.left) {
        lastTickRef.current = rendered.left
        playTick()
      }
    } else if (rendered.phase !== 'question') {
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
  }, [soundOn, rendered, session?.host])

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

  const handleNext = useCallback(async () => {
    if (!session?.host || busy) return
    setBusy(true)
    try {
      const d = await post({ action: 'next', code: rawCode, host: session.host })
      if (d) await fetchState()
    } finally {
      setBusy(false)
    }
  }, [session?.host, busy, post, rawCode, fetchState])

  // Keyboard Enter shortcut for Host to advance stages
  useEffect(() => {
    if (!session?.host || !rendered) return
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return
      if (e.key !== 'Enter') return
      if (rendered.phase === 'lobby' && rendered.board.length > 0) {
        e.preventDefault()
        handleNext()
      } else if (rendered.phase === 'reveal' || rendered.phase === 'leaderboard') {
        e.preventDefault()
        handleNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [session?.host, rendered, handleNext])

  const updateSettings = async (patch: Partial<RoomSettings>) => {
    if (!session?.host || !rendered) return
    const next = { ...rendered.settings, ...patch }
    await post({ action: 'settings', code: rawCode, host: session.host, ...next })
    await fetchState()
  }

  const sendReaction = async (emoji: string) => {
    await post({ action: 'react', code: rawCode, emoji })
    await fetchState()
  }

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Fullscreen unavailable in some embedded contexts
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
      setSession(nextSession)
      await fetchState()
    } finally {
      setBusy(false)
    }
  }

  const handleEndTimer = async () => {
    if (!session?.host || busy) return
    setBusy(true)
    try {
      const d = await post({ action: 'end_timer', code: rawCode, host: session.host })
      if (d) await fetchState()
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

  const copyText = async (value: string, kind: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
      setTimeout(() => setCopied(prev => (prev === kind ? null : prev)), 2000)
    } catch {
      setErr('Could not copy automatically.')
    }
  }

  const handleLeave = () => {
    clearSession(rawCode)
    router.push('/')
  }

  const handleHostNew = async () => {
    if (busy) return
    setBusy(true)
    try {
      const d = await post({ action: 'create' })
      if (!d) return
      writeSession(d.code, { host: d.host })
      router.push(`/play/${d.code}`)
    } finally {
      setBusy(false)
    }
  }

  const stageClass = exiting ? 'stage-exit-left' : 'stage-enter'
  const view = rendered
  const playerCount = view?.board.length ?? 0
  const maxScore = Math.max(1000, ...(view?.board.map(p => p.score) ?? [1000]))
  const myRank = session?.id && view ? view.board.findIndex(p => p.id === session.id) + 1 : 0
  const myEntry = session?.id && view ? view.board.find(p => p.id === session.id) : undefined
  const totalVotes = view?.question?.counts?.reduce((acc, n) => acc + n, 0) ?? 0
  const roundSeconds = view?.settings?.seconds ?? 20
  const timePercent =
    view?.phase === 'question' ? Math.max(0, Math.min(100, (view.left / roundSeconds) * 100)) : 0
  const reactions = view?.reactions ?? []

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#101828]">
      <Navbar
        inRoom
        roomCode={rawCode}
        isHost={Boolean(session?.host)}
        onLeave={handleLeave}
      />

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

      {/* Mentimeter QR Code Modal (Accessible Anytime During Live Game) */}
      {showQrModal && qr && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/55 p-4 backdrop-blur-[2px]"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-[#E4E7EC] bg-white p-6 text-center shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <p className="text-xs font-bold tracking-[0.16em] text-[#196CFF] uppercase">
              Scan to Join
            </p>
            <p className="mt-1 text-2xl font-extrabold tracking-[0.08em] text-[#101828] tabular-nums">
              {rawCode.length === 6 ? `${rawCode.slice(0, 3)} ${rawCode.slice(3)}` : rawCode}
            </p>
            <img src={qr} alt="Room QR code" className="mx-auto mt-4 h-52 w-52 rounded-xl border border-[#E4E7EC] p-2" />
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="mt-5 w-full rounded-xl bg-[#101828] py-2.5 text-sm font-bold text-white hover:bg-[#1D2939]"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Mentimeter Bottom-Right Live Voter / Player Counter Pill */}
      {!notFound && session && view && view.phase !== 'finished' && (
        <div
          className="fixed right-4 bottom-4 z-20 inline-flex items-center gap-2 rounded-full border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-extrabold text-[#101828] shadow-sm tabular-nums sm:right-6 sm:bottom-6 sm:text-sm"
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

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-16 sm:px-6 lg:px-8">
        {err && (
          <div
            role="alert"
            className="stage-enter mx-auto mb-5 flex max-w-xl items-center justify-center gap-2 rounded-xl border border-[#FECACA] bg-[#FFF1F1] px-4 py-3 text-sm font-semibold text-[#B42318]"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FF5A5F] text-xs font-bold text-white">
              !
            </span>
            <span>{err}</span>
          </div>
        )}

        {/* Room Not Found */}
        {notFound && (
          <section className="stage-enter mx-auto max-w-xl rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center sm:p-12">
            <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">Room not found</h1>
            <p className="mt-2 text-sm font-medium text-[#475467]">
              Room{' '}
              <span className="font-extrabold text-[#101828] tabular-nums">
                {rawCode.length === 6 ? `${rawCode.slice(0, 3)} ${rawCode.slice(3)}` : rawCode}
              </span>{' '}
              may have expired or does not exist.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/join"
                className="btn-slide rounded-xl bg-[#196CFF] px-6 py-3 text-sm font-bold text-white hover:bg-[#155EEF]"
              >
                Try Another Code
              </Link>
              <Link
                href="/"
                className="btn-slide rounded-xl border border-[#D0D5DD] bg-white px-6 py-3 text-sm font-bold text-[#101828] hover:border-[#196CFF]"
              >
                Back Home
              </Link>
            </div>
          </section>
        )}

        {/* Inline Join Screen for Direct QR Visitors */}
        {!notFound && hydrated && !session && (
          <section className="stage-enter mx-auto max-w-2xl space-y-6">
            <div className="overflow-hidden rounded-2xl bg-[#101828]">
              <div className="flex h-1.5 w-full">
                <div className="flex-1 bg-[#196CFF]" />
                <div className="flex-1 bg-[#FF5A5F]" />
                <div className="flex-1 bg-[#0F9D7A]" />
                <div className="flex-1 bg-[#F5A623]" />
              </div>
              <div className="px-6 py-8 text-center sm:py-10">
                <p className="text-xs font-bold tracking-[0.16em] text-[#93C5FD] uppercase">
                  Join Room {rawCode.length === 6 ? `${rawCode.slice(0, 3)} ${rawCode.slice(3)}` : rawCode}
                </p>
                <h1 className="mt-2.5 text-2xl font-extrabold tracking-[-0.04em] text-white sm:text-4xl">
                  Pick your avatar &amp; jump in
                </h1>
              </div>
            </div>

            <form
              onSubmit={handleInlineJoin}
              className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-8"
            >
              <div>
                <label
                  htmlFor="inline-join-name"
                  className="mb-1.5 block text-xs font-bold tracking-wider text-[#344054] uppercase"
                >
                  Nickname
                </label>
                <input
                  id="inline-join-name"
                  maxLength={20}
                  placeholder="e.g. Amina"
                  value={joinName}
                  onChange={e => {
                    setJoinName(e.target.value)
                    if (err) setErr('')
                  }}
                  className="w-full rounded-xl border border-[#D0D5DD] bg-[#FAF9F6] px-4 py-3 text-base font-bold text-[#101828] placeholder:font-medium placeholder:text-[#98A2B3] focus:border-[#196CFF] focus:bg-white focus:outline-none"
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
                    className="text-xs font-bold text-[#196CFF] hover:text-[#155EEF]"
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
                    {TEAMS.slice(0, s.settings.teamCount ?? 2).map(t => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setJoinTeam(t.id)}
                        className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                          joinTeam === t.id ? 'text-white' : 'border-[#E4E7EC] bg-white text-[#101828]'
                        }`}
                        style={joinTeam === t.id ? { backgroundColor: t.bg, borderColor: t.bg } : undefined}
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
                className="btn-slide mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#196CFF] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#155EEF] disabled:opacity-60 sm:text-base"
              >
                <span>{busy ? 'Joining…' : 'Enter Waiting Room'}</span>
                <span aria-hidden="true" className="btn-arrow">
                  →
                </span>
              </button>
            </form>
          </section>
        )}

        {!notFound && hydrated && session && !view && (
          <div className="mx-auto max-w-2xl rounded-2xl border border-[#E4E7EC] bg-white p-12 text-center">
            <p className="text-sm font-bold text-[#196CFF]">Connecting to room…</p>
          </div>
        )}

        {/* ==================== 5-PHASE MENTIMETER ROOM ==================== */}
        {!notFound && session && view && (
          <div key={`${view.phase}-${view.q}`} className={stageClass}>
            {/* Mentimeter Top Presenter Join & Control Bar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#475467] sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                <span>Join at</span>
                <span className="font-extrabold text-[#101828]">aayahplay</span>
                <span className="text-[#CBD5E1]">|</span>
                <span>Use code</span>
                <span className="rounded-md bg-[#EEF4FF] px-2 py-0.5 font-extrabold tracking-wider text-[#196CFF] tabular-nums">
                  {rawCode.length === 6 ? `${rawCode.slice(0, 3)} ${rawCode.slice(3)}` : rawCode}
                </span>
                {session.host && qr && (
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    title="Show QR code"
                    className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EC] bg-[#FAF9F6] px-2 py-1 text-[11px] font-bold text-[#101828] hover:border-[#196CFF] hover:text-[#196CFF]"
                  >
                    <FlatQrIcon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">QR</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-bold text-[#101828] transition-colors hover:border-[#196CFF] hover:bg-[#EEF4FF]"
                >
                  <FlatSoundIcon muted={!soundOn} className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{soundOn ? 'Sound' : 'Muted'}</span>
                </button>
                {session.host && view.phase !== 'finished' && (
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-bold text-[#101828] transition-colors hover:border-[#196CFF] hover:bg-[#EEF4FF]"
                  >
                    <FlatFullscreenIcon active={isFullscreen} className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Present'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* PHASE 1: WAITING ROOM */}
            {view.phase === 'lobby' && (
              <div className="space-y-6">
                <section className="overflow-hidden rounded-2xl bg-[#101828] text-white">
                  <div className="flex h-1.5 w-full">
                    <div className="flex-1 bg-[#196CFF]" />
                    <div className="flex-1 bg-[#FF5A5F]" />
                    <div className="flex-1 bg-[#0F9D7A]" />
                    <div className="flex-1 bg-[#F5A623]" />
                  </div>

                  <div className="px-5 py-8 text-center sm:px-10 sm:py-10">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3.5 py-1 text-xs font-bold tracking-wide text-white uppercase">
                      <span className="h-2 w-2 rounded-full bg-[#0F9D7A]" />
                      Waiting Room
                    </span>

                    <p className="mt-4 text-xs font-bold tracking-[0.2em] text-[#93C5FD] uppercase">
                      {view.title ? `${view.title} · Room Code` : 'Room Code'}
                    </p>
                    <h1 className="mt-1 text-4xl font-extrabold tracking-[0.08em] text-white tabular-nums sm:text-6xl lg:text-7xl">
                      {rawCode.length === 6 ? `${rawCode.slice(0, 3)} ${rawCode.slice(3)}` : rawCode}
                    </h1>

                    {session.host && qr && (
                      <div className="mx-auto mt-6 w-fit rounded-2xl bg-white p-3">
                        <img
                          src={qr}
                          alt="Scan to join waiting room"
                          className="h-40 w-40 rounded-lg sm:h-48 sm:w-48"
                        />
                      </div>
                    )}

                    {!session.host && (
                      <div className="mx-auto mt-6 flex max-w-xs flex-col items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-6 py-5">
                        <PlayerAvatar avatarId={session.avatar} size="lg" />
                        <p className="text-base font-extrabold">{session.name}</p>
                        <p className="text-xs font-medium text-[#D0D5DD]">
                          Waiting for the host to start the countdown.
                        </p>
                      </div>
                    )}

                    <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => copyText(`${window.location.origin}/play/${rawCode}`, 'link')}
                        className="btn-slide rounded-xl bg-[#196CFF] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#155EEF] sm:text-sm"
                      >
                        {copied === 'link' ? 'Link Copied' : 'Copy Join Link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(rawCode, 'code')}
                        className="btn-slide rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-xs font-bold text-white hover:bg-white/20 sm:text-sm"
                      >
                        {copied === 'code' ? 'Code Copied' : 'Copy Code'}
                      </button>
                    </div>
                  </div>
                </section>

                {/* Host Game Settings Panel */}
                {session.host && (
                  <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                      <div>
                        <p className="text-xs font-bold tracking-wider text-[#475467] uppercase">
                          Timer
                        </p>
                        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                          {([10, 15, 20, 30] as const).map(sec => (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => updateSettings({ seconds: sec })}
                              className={`rounded-lg border py-2 text-xs font-bold transition-colors ${
                                view.settings.seconds === sec
                                  ? 'border-[#196CFF] bg-[#196CFF] text-white'
                                  : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828] hover:border-[#196CFF]'
                              }`}
                            >
                              {sec}s
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-bold tracking-wider text-[#475467] uppercase">
                          Scoring
                        </p>
                        <div className="mt-2.5 flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateSettings({ speedScoring: true })}
                            className={`flex-1 rounded-lg border py-2 text-xs font-bold transition-colors ${
                              view.settings.speedScoring
                                ? 'border-[#0F9D7A] bg-[#0F9D7A] text-white'
                                : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828] hover:border-[#0F9D7A]'
                            }`}
                          >
                            Speed
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSettings({ speedScoring: false })}
                            className={`flex-1 rounded-lg border py-2 text-xs font-bold transition-colors ${
                              !view.settings.speedScoring
                                ? 'border-[#0F9D7A] bg-[#0F9D7A] text-white'
                                : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828] hover:border-[#0F9D7A]'
                            }`}
                          >
                            Fixed
                          </button>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-bold tracking-wider text-[#475467] uppercase">
                          Leaderboards
                        </p>
                        <div className="mt-2.5 flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateSettings({ showLeaderboard: true })}
                            className={`flex-1 rounded-lg border py-2 text-xs font-bold transition-colors ${
                              view.settings.showLeaderboard
                                ? 'border-[#101828] bg-[#101828] text-white'
                                : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828] hover:border-[#101828]'
                            }`}
                          >
                            Show
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSettings({ showLeaderboard: false })}
                            className={`flex-1 rounded-lg border py-2 text-xs font-bold transition-colors ${
                              !view.settings.showLeaderboard
                                ? 'border-[#101828] bg-[#101828] text-white'
                                : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828] hover:border-[#101828]'
                            }`}
                          >
                            End
                          </button>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-bold tracking-wider text-[#475467] uppercase">
                          Team Mode
                        </p>
                        <div className="mt-2.5 grid grid-cols-4 gap-1">
                          <button
                            type="button"
                            onClick={() => updateSettings({ teamMode: false })}
                            className={`rounded-lg border py-2 text-[11px] font-bold transition-colors ${
                              !view.settings.teamMode
                                ? 'border-[#FF5A5F] bg-[#FF5A5F] text-white'
                                : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828] hover:border-[#FF5A5F]'
                            }`}
                          >
                            Solo
                          </button>
                          {([2, 3, 4] as const).map(n => {
                            const active =
                              view.settings.teamMode && (view.settings.teamCount ?? 2) === n
                            return (
                              <button
                                key={n}
                                type="button"
                                onClick={() =>
                                  updateSettings({ teamMode: true, teamCount: n })
                                }
                                className={`rounded-lg border py-2 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#FF5A5F] bg-[#FF5A5F] text-white'
                                    : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828] hover:border-[#FF5A5F]'
                                }`}
                              >
                                {n} Teams
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-bold tracking-wider text-[#475467] uppercase">
                          Late Join
                        </p>
                        <div className="mt-2.5 flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateSettings({ allowLateJoin: true })}
                            className={`flex-1 rounded-lg border py-2 text-xs font-bold transition-colors ${
                              view.settings.allowLateJoin
                                ? 'border-[#F5A623] bg-[#F5A623] text-[#101828]'
                                : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828] hover:border-[#F5A623]'
                            }`}
                          >
                            Allow
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSettings({ allowLateJoin: false })}
                            className={`flex-1 rounded-lg border py-2 text-xs font-bold transition-colors ${
                              !view.settings.allowLateJoin
                                ? 'border-[#F5A623] bg-[#F5A623] text-[#101828]'
                                : 'border-[#D0D5DD] bg-[#FAF9F6] text-[#101828] hover:border-[#F5A623]'
                            }`}
                          >
                            Lock
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>
                )}

                {/* Players in the Room */}
                <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[#101828]">
                        Players in the room
                      </h2>
                      <p className="text-sm font-medium text-[#475467]">
                        {playerCount === 0
                          ? 'Share the room code or QR above so players can join.'
                          : `${view.settings.seconds}s rounds · ${view.settings.speedScoring ? 'Speed scoring' : 'Fixed 1,000 pts'}`}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#D1FAE5] px-3.5 py-1 text-xs font-bold text-[#047857] tabular-nums">
                      {playerCount} / 50 ready
                    </span>
                  </div>

                  {playerCount > 0 ? (
                    playerCount <= 16 ? (
                      <div className="warm-dots relative mt-5 min-h-[280px] overflow-hidden rounded-2xl border border-[#E4E7EC] sm:min-h-[340px]">
                        {view.board.map((p, idx) => {
                          const isMe = p.id === session.id
                          const spot = getDanceSpot(idx, playerCount)
                          const danceClass = DANCE_CLASSES[idx % DANCE_CLASSES.length]
                          const dur = `${(3.1 + (idx % 4) * 0.45).toFixed(2)}s`
                          const delay = `${((idx * 0.27) % 1.4).toFixed(2)}s`
                          return (
                            <div
                              key={p.id}
                              style={{ left: spot.left, top: spot.top }}
                              className="absolute -translate-x-1/2 -translate-y-1/2"
                            >
                              <div className="dancer-pop">
                                <div
                                  className={`${danceClass} flex flex-col items-center`}
                                  style={
                                    {
                                      '--dance-dur': dur,
                                      '--dance-delay': delay,
                                    } as React.CSSProperties
                                  }
                                >
                                  <PlayerAvatar
                                    avatarId={p.avatar}
                                    size="lg"
                                    className={isMe ? 'ring-2 ring-[#196CFF] ring-offset-2' : ''}
                                  />
                                  <span
                                    className={`mt-1.5 max-w-[100px] truncate rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                      isMe
                                        ? 'border-[#196CFF] bg-[#196CFF] text-white'
                                        : 'border-[#E4E7EC] bg-white text-[#101828]'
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
                    ) : (
                      <div className="warm-dots mt-5 flex flex-wrap items-center justify-center gap-4 overflow-hidden rounded-2xl border border-[#E4E7EC] p-6">
                        {view.board.map((p, idx) => {
                          const isMe = p.id === session.id
                          const danceClass = DANCE_CLASSES[idx % DANCE_CLASSES.length]
                          const dur = `${(3.1 + (idx % 4) * 0.45).toFixed(2)}s`
                          const delay = `${((idx * 0.21) % 1.4).toFixed(2)}s`
                          return (
                            <div
                              key={p.id}
                              className={`${danceClass} flex flex-col items-center`}
                              style={
                                {
                                  '--dance-dur': dur,
                                  '--dance-delay': delay,
                                } as React.CSSProperties
                              }
                            >
                              <PlayerAvatar
                                avatarId={p.avatar}
                                size="md"
                                className={isMe ? 'ring-2 ring-[#196CFF] ring-offset-1' : ''}
                              />
                              <span
                                className={`mt-1 max-w-[88px] truncate rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                  isMe
                                    ? 'border-[#196CFF] bg-[#196CFF] text-white'
                                    : 'border-[#E4E7EC] bg-white text-[#101828]'
                                }`}
                              >
                                {p.name}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    )
                  ) : (
                    <div className="mt-5 rounded-xl border border-dashed border-[#D0D5DD] bg-[#FAF9F6] py-9 text-center text-sm font-medium text-[#667085]">
                      Waiting for the first player to join…
                    </div>
                  )}

                  {/* Live Flat Reactions Strip */}
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] pt-5">
                    <span className="text-xs font-semibold text-[#667085]">Send a reaction:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {FLAT_REACTIONS.map(r => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => sendReaction(r.id)}
                          aria-label={r.label}
                          title={r.label}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E7EC] bg-[#FAF9F6] transition-transform hover:scale-110 hover:border-[#196CFF] active:scale-95"
                          style={{ color: r.color }}
                        >
                          <FlatReactionIcon id={r.id} className="h-4 w-4" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {session.host && (
                    <div className="mt-6 flex flex-col items-center gap-2">
                      <button
                        type="button"
                        disabled={!playerCount || busy}
                        onClick={handleNext}
                        className="btn-slide flex w-full items-center justify-center gap-2 rounded-xl bg-[#196CFF] px-8 py-3.5 text-sm font-bold text-white hover:bg-[#155EEF] disabled:cursor-not-allowed disabled:bg-[#D0D5DD] disabled:text-[#667085] sm:w-auto sm:min-w-[240px] sm:text-base"
                      >
                        <span>{busy ? 'Starting…' : 'Start Countdown'}</span>
                        <span aria-hidden="true" className="btn-arrow">
                          →
                        </span>
                      </button>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* PHASE 2: ACTIVE QUESTION */}
            {view.phase === 'question' && view.question && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#101828] px-3.5 py-1.5 text-xs font-bold text-white sm:text-sm">
                      Question {view.q + 1} / {view.total}
                    </span>
                    {view.question.type && QUIZ_TYPE_LABELS[view.question.type] && (
                      <span className="rounded-full bg-[#EEF4FF] px-3 py-1.5 text-xs font-bold text-[#196CFF]">
                        {QUIZ_TYPE_LABELS[view.question.type]}
                      </span>
                    )}
                    <span className="rounded-full border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-xs font-bold text-[#475467] tabular-nums sm:text-sm">
                      {view.answered} / {playerCount} answered
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {session.host && (
                      <button
                        type="button"
                        onClick={handleEndTimer}
                        disabled={busy}
                        className="rounded-full border border-[#D0D5DD] bg-white px-3.5 py-1.5 text-xs font-bold text-[#101828] hover:border-[#FF5A5F] hover:text-[#D92D20] sm:text-sm"
                      >
                        End Timer
                      </button>
                    )}
                    <div
                      className={`inline-flex min-w-[60px] items-center justify-center rounded-full px-3.5 py-1.5 text-sm font-extrabold tabular-nums ${
                        view.left <= 5
                          ? 'bg-[#FF5A5F] text-white'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {view.left}s
                    </div>
                  </div>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E4E7EC]">
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ease-linear ${
                      view.left <= 5 ? 'bg-[#FF5A5F]' : 'bg-[#196CFF]'
                    }`}
                    style={{ width: `${timePercent}%` }}
                  />
                </div>

                <div className="rounded-2xl border border-[#E4E7EC] bg-white px-5 py-7 text-center sm:px-8 sm:py-10">
                  <p className="text-xs font-bold tracking-[0.12em] text-[#196CFF] uppercase sm:text-sm">
                    {view.question.prompt || 'Which Surah matches this clue?'}
                  </p>

                  {/* Multi-Icon Combo OR Single Flat Vector Clue */}
                  {view.question.clues && view.question.clues.length > 1 ? (
                    <div className="my-5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                      {view.question.clues.map((ic, idx) => (
                        <span key={`${ic}-${idx}`} className="flex items-center gap-2.5">
                          <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] text-[#196CFF] sm:h-20 sm:w-20">
                            <FlatClueIcon clue={ic} className="h-9 w-9 sm:h-10 sm:w-10" />
                          </span>
                          {idx < view.question!.clues!.length - 1 && (
                            <span className="text-2xl font-extrabold text-[#196CFF]">+</span>
                          )}
                        </span>
                      ))}
                    </div>
                  ) : !view.question.arabic && !view.question.translation && !view.question.audioUrl ? (
                    <div className="my-5 flex justify-center">
                      <span className="flex h-20 w-20 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] text-[#196CFF] sm:h-24 sm:w-24">
                        <FlatClueIcon clue={view.question.clue} className="h-11 w-11 sm:h-12 sm:w-12" />
                      </span>
                    </div>
                  ) : (
                    <div className="my-3 flex justify-center">
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#196CFF]">
                        <FlatClueIcon clue={view.question.clue} className="h-6 w-6" />
                      </span>
                    </div>
                  )}

                  {/* Arabic Ayah (RTL in Scheherazade New) */}
                  {view.question.arabic && (
                    <p
                      dir="rtl"
                      className="font-arabic mx-auto my-4 max-w-2xl rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] px-6 py-5 text-3xl font-normal text-[#101828] sm:text-4xl"
                    >
                      {view.question.arabic}
                    </p>
                  )}

                  {/* English Translation / Blank / Story Clue */}
                  {view.question.translation && (
                    <p className="mx-auto my-3 max-w-2xl text-base leading-relaxed font-semibold text-[#344054] sm:text-lg">
                      {view.question.translation}
                    </p>
                  )}

                  {/* Audio Recitation Player */}
                  {view.question.audioUrl && (
                    <div className="mx-auto my-4 max-w-md rounded-xl border border-[#BFDBFE] bg-[#EEF4FF] p-3">
                      <audio
                        controls
                        src={view.question.audioUrl}
                        preload="auto"
                        className="h-10 w-full"
                      />
                    </div>
                  )}

                  {/* Hint Pill */}
                  {view.question.hint && (
                    <p className="mx-auto mb-3 inline-flex rounded-full bg-[#FEF3C7] px-3.5 py-1 text-xs font-bold text-[#92400E]">
                      Hint: {view.question.hint}
                    </p>
                  )}

                  {session.host ? (
                    <p className="text-xs font-medium text-[#667085]">
                      Auto-reveals as soon as everyone locks in an answer.
                    </p>
                  ) : picked !== null ? (
                    <span className="inline-flex rounded-full bg-[#D1FAE5] px-4 py-1.5 text-xs font-bold text-[#047857]">
                      Answer locked in — sit tight for the reveal
                    </span>
                  ) : (
                    <p className="text-xs font-medium text-[#667085]">
                      {view.settings.speedScoring
                        ? 'Faster correct answers earn up to 1,000 points.'
                        : 'Every correct answer earns 1,000 points.'}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {view.question.options.map((opt, i) => {
                    const st = OPTION_STYLES[i] ?? OPTION_STYLES[0]
                    const isPicked = picked === i
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(session.host) || picked !== null}
                        onClick={() => handleAnswer(i)}
                        style={{ '--stagger-index': i } as React.CSSProperties}
                        className={`stagger-item btn-slide flex w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-4 text-left disabled:cursor-default sm:px-5 sm:py-5 ${
                          isPicked
                            ? 'border-[#101828] bg-[#101828] text-white'
                            : 'border-[#E4E7EC] bg-white text-[#101828] hover:border-[#196CFF]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${st.badge}`}
                          >
                            {st.letter}
                          </span>
                          <span className="truncate whitespace-nowrap text-base font-extrabold sm:text-[17px]">
                            {opt}
                          </span>
                        </div>
                        {isPicked && (
                          <span className="shrink-0 whitespace-nowrap rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                            Locked
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </section>
            )}

            {/* PHASE 3: ANSWER REVEAL + VOTE DISTRIBUTION */}
            {view.phase === 'reveal' && view.question && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full bg-[#101828] px-3.5 py-1.5 text-xs font-bold text-white sm:text-sm">
                    Question {view.q + 1} · Answer Revealed
                  </span>
                  <span className="rounded-full border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-xs font-bold text-[#475467] tabular-nums sm:text-sm">
                    {totalVotes} {totalVotes === 1 ? 'response' : 'responses'}
                  </span>
                </div>

                <div className="flex flex-col items-center rounded-2xl border border-[#E4E7EC] bg-white px-6 py-6 text-center sm:flex-row sm:justify-between sm:text-left">
                  <div className="flex items-center gap-4">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#D1FAE5] text-[#0F9D7A]">
                      <FlatClueIcon clue={view.question.clues?.[0] ?? view.question.clue} className="h-7 w-7" />
                    </span>
                    <div>
                      <p className="text-xs font-bold tracking-wider text-[#0F9D7A] uppercase">
                        Correct Answer
                      </p>
                      <p className="text-2xl font-extrabold text-[#101828] sm:text-3xl">
                        {view.question.answer !== null
                          ? view.question.options[view.question.answer]
                          : ''}
                      </p>
                    </div>
                  </div>

                  {!session.host && view.myRound && (
                    <div
                      className={`mt-4 rounded-xl px-5 py-3 text-center sm:mt-0 sm:min-w-[160px] ${
                        view.myRound.correct
                          ? 'bg-[#0F9D7A] text-white'
                          : 'bg-[#F4F1EA] text-[#101828]'
                      }`}
                    >
                      <p className="text-[11px] font-bold tracking-wider uppercase opacity-90">
                        {view.myRound.correct
                          ? 'Correct'
                          : view.myRound.choice === null
                            ? 'Time Up'
                            : 'Not This Time'}
                      </p>
                      <p className="mt-0.5 text-2xl font-extrabold tabular-nums">
                        +{view.myRound.points} pts
                      </p>
                    </div>
                  )}
                </div>

                {view.question.context && (
                  <div className="rounded-xl border border-[#A7F3D0] bg-[#D1FAE5]/55 px-5 py-3.5 text-sm font-semibold text-[#065F46]">
                    <span className="mr-2 rounded bg-[#0F9D7A] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                      Learn
                    </span>
                    {view.question.context}
                  </div>
                )}

                {/* Mentimeter Vertical Column Bar Chart Reveal */}
                <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-8">
                  <div
                    className={`grid h-56 items-end gap-3 border-b-2 border-[#E4E7EC] px-2 sm:h-64 sm:gap-6 ${
                      view.question.options.length === 2 ? 'grid-cols-2' : 'grid-cols-4'
                    }`}
                  >
                    {view.question.options.map((opt, i) => {
                      const st = OPTION_STYLES[i] ?? OPTION_STYLES[0]
                      const count = view.question?.counts?.[i] ?? 0
                      const maxCount = Math.max(1, ...(view.question?.counts ?? [1]))
                      const barPct = count > 0 ? Math.max(14, Math.round((count / maxCount) * 84)) : 4
                      const isCorrect = view.question?.answer === i
                      const isMyWrong = !session.host && view.myRound?.choice === i && !isCorrect

                      return (
                        <div key={opt} className="flex h-full flex-col items-center justify-end gap-2">
                          <div className="flex flex-col items-center gap-1">
                            {isCorrect && (
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F9D7A] text-white">
                                <FlatCheckIcon className="h-3.5 w-3.5" />
                              </span>
                            )}
                            {isMyWrong && (
                              <span className="rounded-full bg-[#FFE4DE] px-2 py-0.5 text-[10px] font-bold text-[#D92D20] uppercase">
                                You
                              </span>
                            )}
                            <span className="text-sm font-extrabold text-[#101828] tabular-nums sm:text-base">
                              {count}
                            </span>
                          </div>
                          <div
                            className={`bar-vertical-animate w-full max-w-[96px] rounded-t-xl ${
                              isCorrect ? 'bg-[#0F9D7A]' : count > 0 ? st.bar : 'bg-[#E4E7EC]'
                            }`}
                            style={{ height: barsReady ? `${barPct}%` : '4%' }}
                          />
                        </div>
                      )
                    })}
                  </div>

                  <div
                    className={`mt-3 grid gap-3 text-center sm:gap-6 ${
                      view.question.options.length === 2 ? 'grid-cols-2' : 'grid-cols-4'
                    }`}
                  >
                    {view.question.options.map((opt, i) => {
                      const count = view.question?.counts?.[i] ?? 0
                      const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0
                      const isCorrect = view.question?.answer === i
                      return (
                        <div key={opt} className="min-w-0">
                          <p
                            className={`truncate text-xs font-extrabold sm:text-sm ${
                              isCorrect ? 'text-[#0F9D7A]' : 'text-[#101828]'
                            }`}
                          >
                            {opt}
                          </p>
                          <p className="text-[11px] font-semibold text-[#667085] tabular-nums">
                            {pct}%
                          </p>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Live Flat Reactions Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] bg-white px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {FLAT_REACTIONS.map(r => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => sendReaction(r.id)}
                        aria-label={r.label}
                        title={r.label}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E7EC] bg-[#FAF9F6] transition-transform hover:scale-110 hover:border-[#196CFF] active:scale-95"
                        style={{ color: r.color }}
                      >
                        <FlatReactionIcon id={r.id} className="h-4 w-4" />
                      </button>
                    ))}
                  </div>

                  {session.host && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleNext}
                      className="btn-slide flex items-center gap-2 rounded-xl bg-[#101828] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#1D2939] disabled:opacity-60"
                    >
                      <span>
                        {busy
                          ? 'Loading…'
                          : view.q + 1 >= view.total
                            ? 'See Final Results'
                            : view.settings.showLeaderboard
                              ? 'Show Leaderboard'
                              : 'Next Question'}
                      </span>
                      <span aria-hidden="true" className="btn-arrow">
                        →
                      </span>
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* PHASE 4: DEDICATED ANIMATED LEADERBOARD */}
            {view.phase === 'leaderboard' && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold tracking-[0.14em] text-[#196CFF] uppercase">
                      Standings · After Q{view.q + 1}
                    </p>
                    <h1 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-4xl">
                      Leaderboard
                    </h1>
                  </div>

                  {session.host && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleNext}
                      className="btn-slide flex items-center gap-2 rounded-xl bg-[#196CFF] px-6 py-3 text-sm font-bold text-white hover:bg-[#155EEF] disabled:opacity-60"
                    >
                      <span>{busy ? 'Loading…' : 'Next Question'}</span>
                      <span aria-hidden="true" className="btn-arrow">
                        →
                      </span>
                    </button>
                  )}
                </div>

                <MentimeterLeaderboard
                  board={view.board}
                  fastestId={view.fastestId}
                  myId={session.id}
                  teamMode={view.settings.teamMode}
                  teamBoard={view.teamBoard}
                />
              </section>
            )}

            {/* PHASE 5: FINAL RESULTS PODIUM + MULTI-COLOR CONFETTI */}
            {view.phase === 'finished' && (
              <div className="space-y-6">
                <section className="relative overflow-hidden rounded-2xl bg-[#101828] px-4 pt-10 pb-10 text-center sm:px-10 sm:pt-12 sm:pb-12">
                  <ConfettiBurst />

                  <div className="relative z-10 flex flex-col items-center">
                    <span className="rounded-full bg-white/12 px-4 py-1 text-xs font-bold tracking-wide text-white uppercase">
                      Final Standings · {view.total} Questions
                    </span>
                    <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl">
                      Final Results
                    </h1>
                    {myEntry && (
                      <p className="mt-2.5 rounded-full bg-white/12 px-4 py-1 text-sm font-semibold text-[#DBEAFE]">
                        You finished #{myRank} with {myEntry.score} pts
                      </p>
                    )}

                    {view.board.length > 0 && (
                      <div className="mt-8 grid w-full max-w-2xl grid-cols-3 items-end gap-2 sm:gap-4">
                        {view.board[1] ? (
                          <div className="rounded-t-2xl bg-[#196CFF] px-2 pt-4 pb-5 text-white sm:px-4 sm:pb-7">
                            <PlayerAvatar avatarId={view.board[1].avatar} size="md" className="mx-auto ring-2 ring-white" />
                            <p className="mt-2 text-xs font-extrabold sm:text-sm">2nd</p>
                            <p className="mt-1 truncate text-xs font-bold sm:text-base">{view.board[1].name}</p>
                            <p className="text-[11px] font-semibold text-[#DBEAFE] tabular-nums sm:text-sm">
                              {view.board[1].score} pts
                            </p>
                          </div>
                        ) : (
                          <div />
                        )}

                        <div className="rounded-t-2xl bg-[#F5A623] px-2 pt-5 pb-8 text-[#101828] sm:px-4 sm:pb-11">
                          <PlayerAvatar avatarId={view.board[0].avatar} size="lg" className="mx-auto ring-2 ring-white" />
                          <p className="mt-2 text-xs font-extrabold uppercase sm:text-sm">Winner</p>
                          <p className="mt-1 truncate text-sm font-extrabold sm:text-lg">{view.board[0].name}</p>
                          <p className="text-xs font-bold tabular-nums sm:text-base">
                            {view.board[0].score} pts
                          </p>
                        </div>

                        {view.board[2] ? (
                          <div className="rounded-t-2xl bg-[#FF5A5F] px-2 pt-3 pb-4 text-white sm:px-4 sm:pb-6">
                            <PlayerAvatar avatarId={view.board[2].avatar} size="md" className="mx-auto ring-2 ring-white" />
                            <p className="mt-2 text-xs font-extrabold sm:text-sm">3rd</p>
                            <p className="mt-1 truncate text-xs font-bold sm:text-base">{view.board[2].name}</p>
                            <p className="text-[11px] font-semibold text-[#FFE4DE] tabular-nums sm:text-sm">
                              {view.board[2].score} pts
                            </p>
                          </div>
                        ) : (
                          <div />
                        )}
                      </div>
                    )}

                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                      <button
                        type="button"
                        onClick={handleHostNew}
                        disabled={busy}
                        className="btn-slide rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#101828] hover:bg-[#EEF4FF] disabled:opacity-60"
                      >
                        {busy ? 'Creating…' : 'Host New Game'}
                      </button>
                      <Link
                        href="/"
                        className="btn-slide rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-bold text-white hover:bg-white/20"
                      >
                        Back to Home
                      </Link>
                    </div>
                  </div>
                </section>

                {view.settings.teamMode && view.teamBoard && view.teamBoard.length > 0 && (
                  <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6">
                    <h2 className="mb-3 text-lg font-extrabold text-[#101828]">Team Standings</h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {view.teamBoard.map((tb, idx) => (
                        <div
                          key={tb.id}
                          className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4 text-center"
                          style={{ borderTopWidth: '4px', borderTopColor: tb.color }}
                        >
                          <p className="text-[11px] font-bold tracking-wider uppercase" style={{ color: tb.text }}>
                            #{idx + 1} · {tb.label}
                          </p>
                          <p className="mt-1 text-xl font-extrabold text-[#101828] tabular-nums">
                            {tb.score} pts
                          </p>
                          <p className="text-[11px] font-medium text-[#667085]">
                            {tb.members} {tb.members === 1 ? 'player' : 'players'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-8">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-lg font-extrabold text-[#101828] sm:text-xl">
                      Full Rankings
                    </h2>
                    <span className="rounded-full bg-[#FAF9F6] px-3 py-1 text-xs font-bold text-[#475467] tabular-nums">
                      {view.board.length} players
                    </span>
                  </div>
                  <ol className="space-y-2">
                    {view.board.slice(0, 50).map((p, i) => {
                      const isMe = p.id === session.id
                      return (
                        <li
                          key={p.id}
                          className={`flex items-center justify-between rounded-xl px-4 py-3 ${
                            isMe ? 'border border-[#196CFF] bg-[#EEF4FF]' : 'bg-[#FAF9F6]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-extrabold text-[#101828] tabular-nums">
                              {i + 1}
                            </span>
                            <PlayerAvatar avatarId={p.avatar} size="sm" />
                            <span className="truncate text-sm font-bold text-[#101828]">
                              {p.name}
                              {isMe && (
                                <span className="ml-2 rounded-full bg-[#196CFF] px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                                  You
                                </span>
                              )}
                            </span>
                          </div>
                          <span className="shrink-0 text-sm font-extrabold text-[#196CFF] tabular-nums">
                            {p.score} pts
                          </span>
                        </li>
                      )
                    })}
                  </ol>
                </section>
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
