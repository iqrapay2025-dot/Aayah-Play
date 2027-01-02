'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef, useState } from 'react'
import { AvatarId, AvatarPicker, PlayerAvatar, getRandomAvatar } from '@/components/Avatars'
import { BrandLoader } from '@/components/BrandLoader'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import {
  downloadQuizIcs,
  formatScheduledDateTime,
  formatShortTime,
  getCountdownParts,
} from '@/lib/game/calendar'
import {
  LastActiveRoom,
  RoomSession,
  TEAMS,
  TeamId,
  clearSession,
  formatRoomCode,
  getActiveTeams,
  readLastActiveRoom,
  readSession,
  writeSession,
} from '@/lib/game/session'

type RoomMeta = {
  title: string
  phase: string
  teamMode: boolean
  teamCount: number
  allowLateJoin: boolean
  scheduledFor?: number | null
  lobbyOpensAt?: number | null
  lobbyLocked?: boolean
  lobbyOpenEarly?: boolean
  rsvpCount?: number
}

function JoinFormInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState<AvatarId>('crescent')
  const [team, setTeam] = useState<TeamId | ''>('')
  const [roomMeta, setRoomMeta] = useState<RoomMeta | null>(null)
  const [roomStatus, setRoomStatus] = useState<'idle' | 'loading' | 'found' | 'missing'>('idle')
  const [savedForCode, setSavedForCode] = useState<RoomSession | null>(null)
  const [resumeRoom, setResumeRoom] = useState<(LastActiveRoom & { title?: string }) | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [nowTick, setNowTick] = useState(() => Date.now())
  const unlockFetchedRef = useRef(false)

  const codeRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setAvatar(getRandomAvatar())
    const fromUrl = searchParams.get('code')?.replace(/\D/g, '').slice(0, 6) ?? ''
    if (fromUrl) {
      setCode(fromUrl)
      setTimeout(() => nameRef.current?.focus(), 180)
    } else {
      setTimeout(() => codeRef.current?.focus(), 180)
    }

    const last = readLastActiveRoom()
    if (last && last.code !== fromUrl) {
      fetch(`/api/game?code=${last.code}&meta=1`, { cache: 'no-store' })
        .then(async res => {
          if (res.status === 404 || res.status === 410) {
            clearSession(last.code)
            return
          }
          if (!res.ok) return
          const meta = (await res.json()) as RoomMeta
          if (meta.phase === 'finished') {
            clearSession(last.code)
            return
          }
          setResumeRoom({ ...last, title: meta.title })
        })
        .catch(() => {})
    }
  }, [searchParams])

  useEffect(() => {
    const clean = code.replace(/\D/g, '').slice(0, 6)
    if (clean.length < 6) {
      setRoomMeta(null)
      setRoomStatus('idle')
      setSavedForCode(null)
      setTeam('')
      return
    }
    const existing = readSession(clean)
    setSavedForCode(existing && (existing.id || existing.host || existing.rsvpId) ? existing : null)
    if (existing?.rsvpId && !existing.id) {
      if (existing.name) setName(prev => prev || existing.name || '')
      if (existing.avatar) setAvatar(existing.avatar as AvatarId)
      if (existing.team) setTeam(existing.team)
    }
    const ctrl = new AbortController()
    setRoomStatus('loading')
    fetch(`/api/game?code=${clean}&meta=1`, { cache: 'no-store', signal: ctrl.signal })
      .then(async res => {
        if (!res.ok) {
          setRoomMeta(null)
          setRoomStatus('missing')
          setTeam('')
          return
        }
        const data = (await res.json()) as RoomMeta
        setRoomMeta(data)
        setRoomStatus('found')
        setTeam(prev => {
          if (!data.teamMode || !prev) return ''
          const activeIds = getActiveTeams(data.teamCount).map(t => t.id)
          return activeIds.includes(prev) ? prev : ''
        })
      })
      .catch(() => {
        if (ctrl.signal.aborted) return
        setRoomMeta(null)
        setRoomStatus('idle')
      })
    return () => ctrl.abort()
  }, [code])

  // Live 1-second tick & auto-recheck for scheduled locked rooms
  useEffect(() => {
    const clean = code.replace(/\D/g, '').slice(0, 6)
    if (roomStatus !== 'found' || !roomMeta?.lobbyLocked || !roomMeta.scheduledFor || clean.length < 6) {
      unlockFetchedRef.current = false
      return
    }
    setNowTick(Date.now())
    const recheck = () => {
      fetch(`/api/game?code=${clean}&meta=1`, { cache: 'no-store' })
        .then(async res => {
          if (!res.ok) return
          const data = (await res.json()) as RoomMeta
          setRoomMeta(data)
        })
        .catch(() => {})
    }
    const tick = setInterval(() => {
      const now = Date.now()
      setNowTick(now)
      if (roomMeta.lobbyOpensAt && now >= roomMeta.lobbyOpensAt && !unlockFetchedRef.current) {
        unlockFetchedRef.current = true
        recheck()
      }
    }, 1000)
    const poll = setInterval(recheck, 15_000)
    return () => {
      clearInterval(tick)
      clearInterval(poll)
    }
  }, [code, roomStatus, roomMeta?.lobbyLocked, roomMeta?.scheduledFor, roomMeta?.lobbyOpensAt])

  const cleanCodeNow = code.replace(/\D/g, '').slice(0, 6)
  const isScheduledLocked = Boolean(
    roomStatus === 'found' && roomMeta?.lobbyLocked && roomMeta.scheduledFor
  )
  const isRsvped = Boolean(
    savedForCode?.rsvpId && !savedForCode?.id && !savedForCode?.host
  )
  const scheduledParts =
    isScheduledLocked && roomMeta?.scheduledFor
      ? getCountdownParts(roomMeta.scheduledFor, nowTick)
      : null

  const handleCancelRsvp = async () => {
    if (!savedForCode?.rsvpId || cleanCodeNow.length < 6 || busy) return
    setBusy(true)
    setErr('')
    try {
      const res = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'cancel_rsvp',
          code: cleanCodeNow,
          rsvpId: savedForCode.rsvpId,
        }),
      })
      const data = await res.json().catch(() => ({}))
      clearSession(cleanCodeNow)
      setSavedForCode(null)
      if (res.ok && typeof data.rsvpCount === 'number') {
        setRoomMeta(prev => (prev ? { ...prev, rsvpCount: data.rsvpCount } : prev))
      }
    } catch {
      setErr('Network error while canceling spot. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    const cleanCode = code.replace(/\D/g, '').slice(0, 6)
    if (cleanCode.length < 6) {
      setErr('Enter the 6-digit room code from your host.')
      codeRef.current?.focus()
      return
    }
    if (!name.trim()) {
      setErr(isScheduledLocked ? 'Choose a nickname to reserve your spot.' : 'Choose a nickname before joining.')
      nameRef.current?.focus()
      return
    }
    setBusy(true)
    setErr('')
    try {
      const existing = readSession(cleanCode)
      if (isScheduledLocked) {
        const res = await fetch('/api/game', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'rsvp',
            code: cleanCode,
            name: name.trim(),
            avatar,
            ...(team ? { team } : {}),
            ...(existing?.rsvpId ? { rsvpId: existing.rsvpId } : {}),
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          setErr(data.error ?? 'Could not reserve your spot.')
          return
        }
        const nextSaved: RoomSession = {
          rsvpId: data.rsvpId,
          name: data.name ?? name.trim(),
          avatar: data.avatar ?? avatar,
          ...(data.team ? { team: data.team } : {}),
          expiresAt: (roomMeta?.scheduledFor ?? Date.now()) + 24 * 60 * 60 * 1000,
        }
        writeSession(cleanCode, nextSaved)
        setSavedForCode(nextSaved)
        if (typeof data.rsvpCount === 'number') {
          setRoomMeta(prev => (prev ? { ...prev, rsvpCount: data.rsvpCount } : prev))
        }
        return
      }
      const res = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join',
          code: cleanCode,
          name: name.trim(),
          avatar,
          ...(team ? { team } : {}),
          ...(existing?.id ? { existingId: existing.id } : {}),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErr(data.error ?? 'Could not join this room.')
        return
      }
      writeSession(cleanCode, {
        ...(existing?.host ? { host: existing.host } : {}),
        id: data.id,
        name: data.name ?? name.trim(),
        avatar: data.avatar ?? avatar,
        ...(data.team ? { team: data.team } : {}),
      })
      router.push(`/play/${cleanCode}`)
    } catch {
      setErr('Network error. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stage-enter mx-auto max-w-4xl space-y-6 sm:space-y-8">
      <section className="overflow-hidden rounded-2xl bg-[#101828]">
        <div className="flex h-1 w-full">
          <div className="flex-1 bg-[#3B66F5]" />
          <div className="flex-1 bg-[#E85D75]" />
          <div className="flex-1 bg-[#00A88F]" />
          <div className="flex-1 bg-[#F4A62A]" />
        </div>
        <div className="px-5 py-9 text-center sm:px-10 sm:py-12">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-[0.1em] text-white uppercase">
            <span className="h-2 w-2 rounded-full bg-[#00A88F]" aria-hidden="true" />
            Live Multiplayer · No App Required
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl">
            Step into the waiting room
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm font-medium text-[#D0D5DD] sm:text-base">
            Enter the 6-digit code shown on the host screen, choose your avatar, and get ready to play.
          </p>
        </div>
      </section>

      {/* One-Tap Resume Banner for returning players */}
      {resumeRoom && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#A7F3D0] bg-[#D1FAE5]/70 px-5 py-3.5 text-[#065F46]">
          <div className="min-w-0">
            <p className="text-xs font-extrabold tracking-wider uppercase">
              Active game found
            </p>
            <p className="truncate text-sm font-bold text-[#101828]">
              Room {formatRoomCode(resumeRoom.code)}
              {resumeRoom.name ? ` · Playing as ${resumeRoom.name}` : resumeRoom.isHost ? ' · Host' : ''}
              {resumeRoom.title ? ` (${resumeRoom.title})` : ''}
            </p>
          </div>
          <Link
            href={`/play/${resumeRoom.code}`}
            className="btn-slide shrink-0 rounded-xl bg-[#0F9D7A] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0D8A6B] sm:text-sm"
          >
            Resume Room {formatRoomCode(resumeRoom.code)} →
          </Link>
        </div>
      )}

      {savedForCode && (savedForCode.id || savedForCode.host) && roomStatus === 'found' && roomMeta?.phase !== 'finished' && (
        <div className="menti-hero-rise flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#93C5FD] bg-[#EEF4FF] px-5 py-4 text-[#1E3A8A]">
          <div className="min-w-0">
            <p className="text-xs font-extrabold tracking-wider text-[#196CFF] uppercase">
              Welcome back
            </p>
            <p className="truncate text-sm font-extrabold text-[#101828]">
              {savedForCode.name
                ? `Welcome back, ${savedForCode.name}! Your seat and score are saved.`
                : 'Your host session for this room is still active.'}
            </p>
          </div>
          <Link
            href={`/play/${code.replace(/\D/g, '').slice(0, 6)}`}
            className="btn-slide shrink-0 rounded-xl bg-[#196CFF] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#155EEF] sm:text-sm"
          >
            Continue Your Game →
          </Link>
        </div>
      )}

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={submit}
          className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-8 lg:col-span-8"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="join-code"
                className="mb-1.5 block text-xs font-bold tracking-wider text-[#344054] uppercase"
              >
                6-Digit Room Code
              </label>
              <input
                ref={codeRef}
                id="join-code"
                inputMode="numeric"
                autoComplete="off"
                placeholder="482 910"
                value={formatRoomCode(code)}
                onChange={e => {
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  if (err) setErr('')
                }}
                className="w-full rounded-xl border border-[#D0D5DD] bg-[#FAF9F6] px-4 py-3 text-xl font-extrabold tracking-[0.2em] text-[#101828] placeholder:font-semibold placeholder:tracking-[0.16em] placeholder:text-[#98A2B3] tabular-nums transition-colors focus:border-[#196CFF] focus:bg-white focus:outline-none"
              />
              {roomStatus === 'loading' && (
                <p className="mt-1.5 text-[11px] font-semibold text-[#667085]">
                  Checking room…
                </p>
              )}
              {roomStatus === 'found' && roomMeta && (
                <p className="mt-1.5 flex items-center gap-1.5 truncate text-[11px] font-bold text-[#047857]">
                  <span
                    className={`menti-pulse-dot h-2 w-2 shrink-0 rounded-full ${
                      isScheduledLocked
                        ? 'bg-[#196CFF] text-[#196CFF]'
                        : 'bg-[#0F9D7A] text-[#0F9D7A]'
                    }`}
                  />
                  <span className="truncate">
                    {isScheduledLocked && roomMeta.lobbyOpensAt
                      ? `Scheduled: ${roomMeta.title} · Opens at ${formatShortTime(roomMeta.lobbyOpensAt)}`
                      : `Found: ${roomMeta.title}`}
                  </span>
                </p>
              )}
              {roomStatus === 'missing' && (
                <p className="mt-1.5 text-[11px] font-bold text-[#D92D20]">
                  No active room found for this code
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="join-name"
                className="mb-1.5 block text-xs font-bold tracking-wider text-[#344054] uppercase"
              >
                Nickname
              </label>
              <input
                ref={nameRef}
                id="join-name"
                maxLength={20}
                placeholder="e.g. Amina"
                value={name}
                onChange={e => {
                  setName(e.target.value)
                  if (err) setErr('')
                }}
                className="w-full rounded-xl border border-[#D0D5DD] bg-[#FAF9F6] px-4 py-3 text-base font-bold text-[#101828] placeholder:font-medium placeholder:text-[#98A2B3] transition-colors focus:border-[#196CFF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span key={avatar} className="menti-spring-pop inline-flex">
                  <PlayerAvatar avatarId={avatar} size="xs" className="ring-2 ring-[#196CFF]/30" />
                </span>
                <div>
                  <span className="block text-xs font-bold tracking-wider text-[#344054] uppercase">
                    Choose Your Avatar
                  </span>
                  <span className="block text-[10px] font-medium text-[#667085]">
                    Live preview updates as you pick
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAvatar(getRandomAvatar())}
                className="cursor-pointer rounded-full border border-[#BFDBFE] bg-[#EEF4FF] px-3 py-1 text-xs font-bold text-[#196CFF] transition-all hover:bg-[#DBEAFE] active:scale-95"
              >
                Shuffle
              </button>
            </div>
            <AvatarPicker value={avatar} onChange={setAvatar} />
          </div>

          {roomMeta?.teamMode && (
            <div className="mt-6">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-bold tracking-wider text-[#344054] uppercase">
                  Choose Team{' '}
                  <span className="font-medium normal-case text-[#667085]">
                    ({roomMeta.teamCount} active teams in this room)
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTeam('')}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                    team === ''
                      ? 'border-[#101828] bg-[#101828] text-white'
                      : 'border-[#E4E7EC] bg-white text-[#475467] hover:border-[#101828]'
                  }`}
                >
                  Auto
                </button>
                {getActiveTeams(roomMeta.teamCount).map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTeam(t.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                      team === t.id
                        ? 'text-white'
                        : 'border-[#E4E7EC] bg-white text-[#101828] hover:border-[#93C5FD]'
                    }`}
                    style={
                      team === t.id
                        ? { backgroundColor: t.bg, borderColor: t.bg }
                        : undefined
                    }
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: team === t.id ? '#FFFFFF' : t.bg }}
                    />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!isScheduledLocked && isRsvped && roomStatus === 'found' && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs font-semibold text-[#065F46]">
              <span>
                Waiting room is now open! Tap <strong>Enter Waiting Room</strong> below to join as{' '}
                <strong>{savedForCode?.name || name}</strong>.
              </span>
            </div>
          )}

          {isScheduledLocked && roomMeta?.scheduledFor && scheduledParts && (
            <div className="mt-6 space-y-4 rounded-2xl border border-[#BFDBFE] bg-[#EEF4FF] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#196CFF] uppercase tracking-wider">
                    Scheduled Quiz
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#047857] tabular-nums">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0F9D7A]" aria-hidden="true" />
                    {roomMeta.rsvpCount ?? 0} registered
                  </span>
                </div>
                <span className="text-xs font-bold text-[#1E3A8A]">
                  {formatScheduledDateTime(roomMeta.scheduledFor)}
                </span>
              </div>

              {isRsvped && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs text-[#065F46]">
                  <span className="font-bold">
                    Spot reserved as {savedForCode?.name || name}. We will save it even if you close this tab.
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCancelRsvp()}
                    className="cursor-pointer font-bold text-[#B42318] hover:underline disabled:opacity-50"
                  >
                    Cancel spot
                  </button>
                </div>
              )}

              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { label: 'Days', value: scheduledParts.days },
                  { label: 'Hours', value: scheduledParts.hours },
                  { label: 'Mins', value: scheduledParts.minutes },
                  { label: 'Secs', value: scheduledParts.seconds },
                ].map(cell => (
                  <div
                    key={cell.label}
                    className="rounded-xl border border-[#BFDBFE] bg-white px-2 py-2.5"
                  >
                    <p className="text-xl font-extrabold text-[#101828] tabular-nums sm:text-2xl">
                      {String(cell.value).padStart(2, '0')}
                    </p>
                    <p className="text-[10px] font-bold tracking-wider text-[#667085] uppercase">
                      {cell.label}
                    </p>
                  </div>
                ))}
              </div>

              <p className="text-xs leading-relaxed font-medium text-[#344054]">
                Reserve your spot above now — the waiting room opens 15 minutes before start
                {roomMeta.lobbyOpensAt ? ` (${formatShortTime(roomMeta.lobbyOpensAt)} your local time)` : ''}.
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const origin =
                      typeof window !== 'undefined'
                        ? window.location.origin
                        : 'https://aayahplay.vercel.app'
                    downloadQuizIcs({
                      title: roomMeta.title || 'aayahplay Live Quiz',
                      code: cleanCodeNow,
                      scheduledFor: roomMeta.scheduledFor!,
                      joinUrl: `${origin}/join?code=${cleanCodeNow}`,
                    })
                  }}
                  className="cursor-pointer rounded-full bg-white px-4 py-2 text-xs font-bold text-[#196CFF] border border-[#BFDBFE] transition-colors hover:bg-[#DBEAFE]"
                >
                  Download Calendar (.ics)
                </button>
                <Link
                  href={`/play/${cleanCodeNow}`}
                  className="rounded-full border border-[#BFDBFE] bg-white px-4 py-2 text-xs font-bold text-[#101828] transition-colors hover:border-[#196CFF] hover:text-[#196CFF]"
                >
                  Open Live Countdown Page →
                </Link>
              </div>
            </div>
          )}

          {err && (
            <div
              role="alert"
              className="mt-5 flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FFF1F1] px-4 py-3 text-sm font-semibold text-[#B42318]"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FF5A5F] text-xs font-bold text-white">
                !
              </span>
              <span>{err}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-slide mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#196CFF] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#155EEF] disabled:opacity-60 sm:text-base"
          >
            <span>
              {busy
                ? isScheduledLocked
                  ? 'Reserving Spot…'
                  : 'Joining Room…'
                : isScheduledLocked
                  ? isRsvped
                    ? 'Update Reserved Spot'
                    : 'Reserve My Spot'
                  : 'Enter Waiting Room'}
            </span>
            <span aria-hidden="true" className="btn-arrow">
              →
            </span>
          </button>
        </form>

        <aside className="flex flex-col justify-between gap-5 rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 lg:col-span-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold tracking-[-0.015em] text-[#101828] sm:text-base">
                Live Lobby Preview
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  isScheduledLocked
                    ? 'border-[#BFDBFE] bg-[#EEF4FF] text-[#196CFF]'
                    : roomStatus === 'found'
                      ? 'border-[#00A88F]/35 bg-[#00A88F]/12 text-[#007A67]'
                      : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#475467]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isScheduledLocked
                      ? 'bg-[#196CFF]'
                      : roomStatus === 'found'
                        ? 'bg-[#00A88F]'
                        : 'bg-[#98A2B3]'
                  }`}
                  aria-hidden="true"
                />
                {isScheduledLocked ? 'Scheduled' : roomStatus === 'found' ? 'Found' : 'Ready'}
              </span>
            </div>

            <div className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold tracking-wider text-[#667085] uppercase">
                    Current Session
                  </p>
                  <p className="mt-0.5 text-sm leading-snug font-bold text-[#101828]">
                    {roomMeta?.title || 'Enter a 6-digit code'}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-[#E4E7EC] bg-white px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-[#101828] tabular-nums">
                  {code ? formatRoomCode(code) : '--- ---'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#196CFF]/30 bg-[#EEF4FF]/60 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <span key={avatar} className="menti-spring-pop shrink-0">
                  <PlayerAvatar avatarId={avatar} size="md" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-[#101828]">
                    {name.trim() || 'Your Name'}
                  </p>
                  <p className="text-xs font-medium text-[#475467]">
                    Ready to join
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-[#196CFF]/20 bg-[#EEF4FF] px-2.5 py-0.5 text-[11px] font-bold text-[#196CFF]">
                You
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[#E4E7EC] pt-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#00A88F]" aria-hidden="true" />
              <p className="text-xs font-medium text-[#475467] tabular-nums">
                {isScheduledLocked
                  ? `${roomMeta?.rsvpCount ?? 0} registered`
                  : 'Waiting for host…'}
              </p>
            </div>
            <Link
              href="/create"
              className="shrink-0 text-xs font-bold text-[#196CFF] hover:underline"
            >
              Host a Game
            </Link>
          </div>
        </aside>
      </section>
    </div>
  )
}

export function JoinClient() {
  return (
    <div className="calligraphy-bg flex min-h-screen flex-col bg-[#FAF9F6] text-[#101828]">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-8 lg:px-8">
        <Suspense
          fallback={<BrandLoader fullScreen={false} label="Loading join screen…" />}
        >
          <JoinFormInner />
        </Suspense>
      </main>
      <Footer />
    </div>
  )
}
