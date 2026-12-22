'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FlatClueIcon } from '@/components/FlatIcons'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'
import { writeSession } from '@/lib/game/session'

const STAGES = [
  {
    number: '01',
    title: 'Waiting Room & Settings',
    tag: 'Lobby',
    accent: 'bg-[#196CFF]',
    badge: 'bg-[#EEF4FF] text-[#196CFF]',
    desc: 'Hosts generate a 6-digit code and QR, pick timer length (15s, 20s, or 30s), choose speed vs. fixed scoring, and welcome players with avatars and live reactions.',
  },
  {
    number: '02',
    title: 'Timed Question Rounds',
    tag: 'Play',
    accent: 'bg-[#FF5A5F]',
    badge: 'bg-[#FFE4DE] text-[#D92D20]',
    desc: 'Every screen displays the Surah clue and four color-coded options. Rounds auto-close immediately once all joined players have answered.',
  },
  {
    number: '03',
    title: 'Vote Distribution Reveal',
    tag: 'Reveal',
    accent: 'bg-[#0F9D7A]',
    badge: 'bg-[#D1FAE5] text-[#047857]',
    desc: 'Horizontal bars reveal exact counts and percentages for every choice. Players see immediate feedback, round points earned, and live reactions.',
  },
  {
    number: '04',
    title: 'Animated Leaderboard Slide',
    tag: 'Standings',
    accent: 'bg-[#F5A623]',
    badge: 'bg-[#FEF3C7] text-[#92400E]',
    desc: 'A dedicated scoreboard screen animates every player’s bar upward from the previous total before advancing to the next question or final podium.',
  },
]

const SAMPLE_CLUES = [
  { icon: 'ant', surah: 'An-Naml', hint: 'The Ant — Surah 27', color: 'border-t-[#196CFF]', iconColor: 'text-[#196CFF] bg-[#EEF4FF]' },
  { icon: 'elephant', surah: 'Al-Fil', hint: 'The Elephant — Surah 105', color: 'border-t-[#0F9D7A]', iconColor: 'text-[#0F9D7A] bg-[#D1FAE5]' },
  { icon: 'bee', surah: 'An-Nahl', hint: 'The Bee — Surah 16', color: 'border-t-[#F5A623]', iconColor: 'text-[#B45309] bg-[#FEF3C7]' },
]

export function HowToPlayClient() {
  const router = useRouter()
  const [revealed, setRevealed] = useState<Record<number, boolean>>({})
  const [creating, setCreating] = useState(false)

  const handleHost = async () => {
    if (creating) return
    setCreating(true)
    try {
      const res = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create' }),
      })
      if (!res.ok) return
      const data = await res.json()
      writeSession(data.code, { host: data.host })
      router.push(`/play/${data.code}`)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#101828]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-8 lg:px-8">
        <div className="stage-enter space-y-12 sm:space-y-14">
          <section className="overflow-hidden rounded-2xl bg-[#101828]">
            <div className="flex h-1.5 w-full">
              <div className="flex-1 bg-[#196CFF]" />
              <div className="flex-1 bg-[#FF5A5F]" />
              <div className="flex-1 bg-[#0F9D7A]" />
              <div className="flex-1 bg-[#F5A623]" />
            </div>
            <div className="px-5 py-11 text-center sm:px-10 sm:py-16">
              <p className="text-xs font-bold tracking-[0.16em] text-[#93C5FD] uppercase">
                Game Guide
              </p>
              <h1 className="mx-auto mt-2.5 max-w-2xl text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl">
                How every live game unfolds
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-sm font-medium text-[#D0D5DD] sm:text-base">
                One presenter screen guides the room while everyone plays from their own device—with full host controls and live reactions.
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {STAGES.map((stage, i) => (
              <article
                key={stage.number}
                style={{ '--stagger-index': i } as React.CSSProperties}
                className="stagger-item card-hover overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white"
              >
                <div className={`h-1.5 w-full ${stage.accent}`} />
                <div className="p-6 sm:p-8">
                  <div className="flex items-center justify-between gap-3">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl text-xs font-extrabold ${stage.badge}`}>
                      {stage.number}
                    </span>
                    <span className="rounded-full bg-[#FAF9F6] px-3 py-1 text-xs font-bold tracking-wide text-[#475467] uppercase">
                      {stage.tag}
                    </span>
                  </div>
                  <h2 className="mt-5 text-xl font-extrabold tracking-[-0.02em] text-[#101828] sm:text-2xl">
                    {stage.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                    {stage.desc}
                  </p>
                </div>
              </article>
            ))}
          </section>

          <section
            id="scoring"
            className="scroll-mt-24 rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-6 sm:p-10"
          >
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-bold tracking-[0.14em] text-[#0F9D7A] uppercase">
                  Scoring Modes
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-3xl">
                  Speed-based or fixed points
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                  In <strong>Speed Scoring</strong>, correct answers earn between 500 and 1,000 points based on response time. In <strong>Fixed Mode</strong>, every correct answer earns a flat 1,000 points regardless of speed.
                </p>
              </div>

              <div className="space-y-3 lg:col-span-7">
                {[
                  { label: 'Instant (0–2s)', pts: '950 – 1,000 pts', width: '100%', bg: 'bg-[#0F9D7A]' },
                  { label: 'Quick (5s)', pts: '875 pts', width: '87.5%', bg: 'bg-[#196CFF]' },
                  { label: 'Steady (10s)', pts: '750 pts', width: '75%', bg: 'bg-[#F5A623]' },
                  { label: 'Last Second (20s)', pts: '500 pts', width: '50%', bg: 'bg-[#FF5A5F]' },
                ].map(row => (
                  <div key={row.label} className="rounded-xl border border-[#E4E7EC] bg-white p-4">
                    <div className="mb-2 flex items-center justify-between text-sm font-bold">
                      <span className="text-[#101828]">{row.label}</span>
                      <span className="text-[#475467] tabular-nums">{row.pts}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F4F1EA]">
                      <div className={`h-full rounded-full ${row.bg}`} style={{ width: row.width }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-[0.14em] text-[#FF5A5F] uppercase">
                  Practice Clues
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-3xl">
                  Tap a clue to reveal
                </h2>
              </div>
              <p className="text-sm font-medium text-[#667085]">
                Sample clues from the live trivia deck
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {SAMPLE_CLUES.map((clue, idx) => {
                const open = Boolean(revealed[idx])
                return (
                  <button
                    key={clue.surah}
                    type="button"
                    onClick={() => setRevealed(prev => ({ ...prev, [idx]: !prev[idx] }))}
                    className={`card-hover group flex flex-col items-center rounded-2xl border border-[#E4E7EC] border-t-4 bg-white px-6 py-8 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] ${clue.color}`}
                  >
                    <span className={`flex h-16 w-16 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${clue.iconColor}`}>
                      <FlatClueIcon clue={clue.icon} className="h-9 w-9" />
                    </span>
                    <div className="mt-5 min-h-[52px]">
                      {open ? (
                        <div className="stage-enter">
                          <p className="text-lg font-extrabold text-[#101828]">{clue.surah}</p>
                          <p className="text-xs font-semibold text-[#667085]">{clue.hint}</p>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FAF9F6] px-4 py-2 text-xs font-bold text-[#101828] transition-colors group-hover:bg-[#196CFF] group-hover:text-white">
                          <span>Reveal Surah</span>
                          <span aria-hidden="true" className="btn-arrow">
                            →
                          </span>
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="flex flex-col items-center justify-between gap-5 rounded-2xl bg-[#196CFF] px-6 py-8 text-center sm:flex-row sm:px-10 sm:text-left">
            <div>
              <h2 className="text-xl font-extrabold text-white sm:text-2xl">
                Ready to start a live round?
              </h2>
              <p className="mt-1 text-sm font-medium text-[#DBEAFE]">
                Open a room code in one click — no accounts required.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleHost}
                disabled={creating}
                className="btn-slide rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#101828] hover:bg-[#EEF4FF] disabled:opacity-60"
              >
                {creating ? 'Creating…' : 'Host a Game'}
              </button>
              <Link
                href="/join"
                className="btn-slide rounded-xl border border-white/40 bg-transparent px-6 py-3 text-sm font-bold text-white hover:bg-white/15"
              >
                Join Room
              </Link>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}
