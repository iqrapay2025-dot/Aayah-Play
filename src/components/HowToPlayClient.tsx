'use client'

import Link from 'next/link'
import { useState } from 'react'
import { FlatClueIcon } from '@/components/FlatIcons'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'

const STAGES = [
  {
    number: '01',
    title: 'Waiting Room, Chat & Settings',
    tag: 'Lobby',
    accent: 'bg-[#3B66F5]',
    badge: 'bg-[#EEF4FF] text-[#196CFF]',
    desc: 'Hosts share a 6-digit code and QR, pick 1v1/2v2/Open format, switch quiz mode, topic, or question count live in the lobby, chat with players, or click Join as Player (with answer keys automatically hidden).',
  },
  {
    number: '02',
    title: 'Timed Question Rounds',
    tag: 'Play',
    accent: 'bg-[#E85D75]',
    badge: 'bg-[#FDF2F4] text-[#D92D20]',
    desc: 'Choose from 14 formats — Quran Surahs, preloaded recitation audio, spelling-flexible Type Answer, Sahih Hadith, Sahabah & General Quiz. Rounds close immediately at 100% or start a 10s grace timer at 80% answered.',
  },
  {
    number: '03',
    title: 'Vote Reveal & Evidence',
    tag: 'Reveal',
    accent: 'bg-[#00A88F]',
    badge: 'bg-[#ECFDF9] text-[#007A67]',
    desc: 'Animated bars reveal exact counts for every choice alongside Surah context or Sahih al-Bukhari / Sahih Muslim citations. Auto-flow advances cleanly after a short countdown (with host Pause/Resume).',
  },
  {
    number: '04',
    title: 'Full Leaderboard & Result Cards',
    tag: 'Standings',
    accent: 'bg-[#F4A62A]',
    badge: 'bg-[#FEF6E6] text-[#8A5300]',
    desc: 'Every single player appears on the rising animated leaderboard before advancing automatically to the next question. At the end, share a generated PNG Result Card, chat post-game, export CSV, or Play Again in the same room.',
  },
]

const SAMPLE_CLUES = [
  {
    icon: 'ant',
    surah: 'Surah An-Naml (27:30)',
    quote: '“It is from Sulayman, and indeed it reads: In the name of Allah…”',
    hint: 'Also contains the only Surah with two Basmalahs.',
    iconColor: 'text-[#3B66F5] bg-[#EEF4FF]',
  },
  {
    icon: 'elephant',
    surah: 'Surah Al-Fil (105:1)',
    quote: '“Have you not seen how your Lord dealt with the companions of the elephant?”',
    hint: 'Makkan Surah of 5 verses recounting the Year of the Elephant.',
    iconColor: 'text-[#8A5300] bg-[#FEF6E6]',
  },
  {
    icon: 'bee',
    surah: 'Surah An-Nahl (16:68)',
    quote: '“And your Lord inspired to the bee: Take for yourself among the mountains, houses…”',
    hint: 'Named after the honeybee, highlighting blessings in creation.',
    iconColor: 'text-[#00A88F] bg-[#ECFDF9]',
  },
]

export function HowToPlayClient() {
  const [revealed, setRevealed] = useState<Record<number, boolean>>({})

  return (
    <div className="calligraphy-bg flex min-h-screen flex-col bg-[#FAF9F6] text-[#101828]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-8 lg:px-8">
        <div className="stage-enter space-y-12 sm:space-y-14">
          <section className="overflow-hidden rounded-2xl bg-[#101828]">
            <div className="flex h-1 w-full">
              <div className="flex-1 bg-[#3B66F5]" />
              <div className="flex-1 bg-[#E85D75]" />
              <div className="flex-1 bg-[#00A88F]" />
              <div className="flex-1 bg-[#F4A62A]" />
            </div>
            <div className="px-5 py-11 text-center sm:px-10 sm:py-16">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-[0.14em] text-white uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-[#196CFF]" aria-hidden="true" />
                Game Guide
              </span>
              <h1 className="mx-auto mt-3 max-w-2xl text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl">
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
                <div className={`h-1 w-full ${stage.accent}`} />
                <div className="p-6 sm:p-8">
                  <div className="flex items-center justify-between gap-3">
                    <span className={`inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-extrabold tabular-nums ${stage.badge}`}>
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
            className="scroll-mt-24 rounded-2xl border border-[#E4E7EC] bg-white p-6 sm:p-8"
          >
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="flex flex-col gap-5 lg:col-span-5">
                <div>
                  <p className="text-xs font-bold tracking-[0.14em] text-[#196CFF] uppercase">
                    Scoring Guide
                  </p>
                  <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-3xl">
                    Speed vs. Fixed Points
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                    Hosts can switch between competitive speed scoring or equal-weight classroom mode before starting any room.
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  <div className="flex items-start gap-3 rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF4FF] text-[#196CFF]">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                      </svg>
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#101828] tabular-nums">
                        Speed Scoring · 500–1,000 pts
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#475467]">
                        Correct answers earn a 500 pt base plus up to 500 bonus points for quick reflexes. Wrong answers score 0.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#101828]">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#101828] tabular-nums">
                        Fixed Mode · 1,000 pts
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#475467]">
                        Every correct answer awards a flat 1,000 pts regardless of response speed—ideal for thoughtful study circles.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-5 sm:p-6 lg:col-span-7">
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
                  <span className="text-sm font-bold text-[#101828]">
                    20-Second Round Breakdown
                  </span>
                  <span className="text-xs font-bold text-[#667085] tabular-nums">
                    Max 1,000 pts
                  </span>
                </div>
                <div className="space-y-4">
                  {[
                    { label: 'Instant · 0–2s', pts: '1,000 pts', width: '100%', bg: 'bg-[#00A88F]' },
                    { label: 'Quick · 5s', pts: '875 pts', width: '87.5%', bg: 'bg-[#3B66F5]' },
                    { label: 'Steady · 10s', pts: '750 pts', width: '75%', bg: 'bg-[#F4A62A]' },
                    { label: 'Last Second · 20s', pts: '500 pts', width: '50%', bg: 'bg-[#E85D75]' },
                  ].map(row => (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold sm:text-sm">
                        <span className="text-[#101828] tabular-nums">{row.label}</span>
                        <span className="text-[#475467] tabular-nums">{row.pts}</span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                        <div className={`h-full rounded-full ${row.bg}`} style={{ width: row.width }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-[0.14em] text-[#E85D75] uppercase">
                  Practice Clues
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-3xl">
                  Interactive Practice Clues
                </h2>
              </div>
              <span className="inline-flex items-center rounded-full border border-[#E4E7EC] bg-white px-3 py-1 text-xs font-bold text-[#475467]">
                Tap a clue to reveal
              </span>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-3">
              {SAMPLE_CLUES.map((clue, idx) => {
                const open = Boolean(revealed[idx])
                return (
                  <button
                    key={clue.surah}
                    type="button"
                    aria-expanded={open}
                    onClick={() => setRevealed(prev => ({ ...prev, [idx]: !prev[idx] }))}
                    className="card-hover flex flex-col justify-between gap-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 text-left transition-colors hover:border-[#196CFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF]"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`flex h-10 w-10 items-center justify-center rounded-full ${clue.iconColor}`}>
                          <FlatClueIcon clue={clue.icon} className="h-5 w-5" />
                        </span>
                        <span className="text-xs font-bold text-[#196CFF]">
                          {open ? 'Hide' : 'Reveal'}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed font-bold text-[#101828]">
                        {clue.quote}
                      </p>
                    </div>

                    {open && (
                      <div className="stage-enter rounded-lg border border-[#E4E7EC] bg-[#FAF9F6] p-3">
                        <p className="text-xs font-extrabold text-[#101828]">{clue.surah}</p>
                        <p className="mt-0.5 text-xs text-[#475467]">{clue.hint}</p>
                      </div>
                    )}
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
              <Link
                href="/create"
                className="btn-slide rounded-full bg-white px-6 py-3 text-sm font-bold text-[#101828] hover:bg-[#EEF4FF]"
              >
                Host a Game
              </Link>
              <Link
                href="/join"
                className="btn-slide rounded-full border border-white/40 bg-transparent px-6 py-3 text-sm font-bold text-white hover:bg-white/15"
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
