'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef, useState } from 'react'
import { AvatarId, AvatarPicker, PlayerAvatar, getRandomAvatar } from '@/components/Avatars'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { TEAMS, TeamId, formatRoomCode, writeSession } from '@/lib/game/session'

function JoinFormInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState<AvatarId>('crescent')
  const [team, setTeam] = useState<TeamId | ''>('')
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
  }, [searchParams])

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
      const res = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join',
          code: cleanCode,
          name: name.trim(),
          avatar,
          ...(team ? { team } : {}),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErr(data.error ?? 'Could not join this room.')
        return
      }
      writeSession(cleanCode, {
        id: data.id,
        name: name.trim(),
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
        <div className="flex h-1.5 w-full">
          <div className="flex-1 bg-[#196CFF]" />
          <div className="flex-1 bg-[#FF5A5F]" />
          <div className="flex-1 bg-[#0F9D7A]" />
          <div className="flex-1 bg-[#F5A623]" />
        </div>
        <div className="px-5 py-9 text-center sm:px-10 sm:py-12">
          <p className="text-xs font-bold tracking-[0.16em] text-[#93C5FD] uppercase">
            Join Live Session
          </p>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl">
            Step into the waiting room
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm font-medium text-[#D0D5DD] sm:text-base">
            Enter the 6-digit code shown on the host screen, choose your avatar, and get ready to play.
          </p>
        </div>
      </section>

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
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-[#344054] uppercase">
                Choose Your Avatar
              </span>
              <button
                type="button"
                onClick={() => setAvatar(getRandomAvatar())}
                className="text-xs font-bold text-[#196CFF] transition-colors hover:text-[#155EEF]"
              >
                Shuffle
              </button>
            </div>
            <AvatarPicker value={avatar} onChange={setAvatar} />
          </div>

          <div className="mt-6">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-[#344054] uppercase">
                Team <span className="font-medium normal-case text-[#667085]">(used when host enables Team Mode)</span>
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
              {TEAMS.map(t => (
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
            className="btn-slide mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#196CFF] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#155EEF] disabled:opacity-60 sm:text-base"
          >
            <span>{busy ? 'Joining Room…' : 'Enter Waiting Room'}</span>
            <span aria-hidden="true" className="btn-arrow">
              →
            </span>
          </button>
        </form>

        <aside className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-5 sm:p-6 lg:col-span-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.14em] text-[#196CFF] uppercase">
              Lobby Preview
            </p>
            <div className="mt-5 flex flex-col items-center rounded-xl border border-[#E4E7EC] bg-white p-6 text-center">
              <PlayerAvatar avatarId={avatar} size="xl" />
              <p className="mt-3 text-lg font-extrabold text-[#101828]">
                {name.trim() || 'Your Name'}
              </p>
              <p className="mt-0.5 text-xs font-bold tracking-widest text-[#196CFF] uppercase tabular-nums">
                {code ? `Room ${formatRoomCode(code)}` : 'Room ------'}
              </p>
              <span className="mt-4 inline-flex items-center rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-bold text-[#047857]">
                Ready to join
              </span>
            </div>
          </div>

          <p className="mt-5 text-center text-xs font-medium text-[#667085]">
            Hosting a session?{' '}
            <Link href="/" className="font-bold text-[#196CFF] hover:underline">
              Return home
            </Link>{' '}
            to launch a room.
          </p>
        </aside>
      </section>
    </div>
  )
}

export function JoinClient() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#101828]">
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
