'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef, useState } from 'react'
import { AvatarId, AvatarPicker, PlayerAvatar, getRandomAvatar } from '@/components/Avatars'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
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
    setSavedForCode(existing && (existing.id || existing.host) ? existing : null)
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
      setErr('Choose a nickname before joining.')
      nameRef.current?.focus()
      return
    }
    setBusy(true)
    setErr('')
    try {
      const existing = readSession(cleanCode)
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

      {savedForCode && roomStatus === 'found' && roomMeta?.phase !== 'finished' && (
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
                  <span className="menti-pulse-dot h-2 w-2 shrink-0 rounded-full bg-[#0F9D7A] text-[#0F9D7A]" />
                  <span className="truncate">Found: {roomMeta.title}</span>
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
            <span>{busy ? 'Joining Room…' : 'Enter Waiting Room'}</span>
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
                  roomStatus === 'found'
                    ? 'border-[#00A88F]/35 bg-[#00A88F]/12 text-[#007A67]'
                    : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#475467]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    roomStatus === 'found' ? 'bg-[#00A88F]' : 'bg-[#98A2B3]'
                  }`}
                  aria-hidden="true"
                />
                {roomStatus === 'found' ? 'Found' : 'Ready'}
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
              <p className="text-xs font-medium text-[#475467]">
                Waiting for host…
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
          fallback={
            <div className="mx-auto max-w-4xl rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-12 text-center text-sm font-bold text-[#196CFF]">
              Loading join screen…
            </div>
          }
        >
          <JoinFormInner />
        </Suspense>
      </main>
      <Footer />
    </div>
  )
}
