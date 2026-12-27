'use client'

import { useEffect, useState } from 'react'
import { PlayerAvatar } from '@/components/Avatars'
import {
  FLAT_REACTIONS,
  FlatCheckIcon,
  FlatReactionIcon,
  FlatUsersIcon,
} from '@/components/FlatIcons'

type TabId = 'lobby' | 'question' | 'reveal' | 'leaderboard'

type FloatingReaction = {
  uid: string
  id: string
  color: string
  left: number
}

const TABS: { id: TabId; step: string; label: string }[] = [
  { id: 'lobby', step: '01', label: 'Waiting Room' },
  { id: 'question', step: '02', label: 'Live Question' },
  { id: 'reveal', step: '03', label: 'Vote Reveal' },
  { id: 'leaderboard', step: '04', label: 'Leaderboard' },
]

const SAMPLE_PLAYERS = [
  { name: 'Amina', avatar: 'arch', score: 2680, delta: 940, color: '#3B66F5' },
  { name: 'Yusuf', avatar: 'compass', score: 2510, delta: 880, color: '#E85D75' },
  { name: 'Zainab', avatar: 'crescent', score: 2340, delta: 910, color: '#7C5CFA' },
  { name: 'Bilal', avatar: 'book', score: 1980, delta: 720, color: '#00A88F' },
  { name: 'Fatimah', avatar: 'lantern', score: 1860, delta: 850, color: '#F4A62A' },
]

const SCATTER_POS = [
  { left: '14%', top: '28%' },
  { left: '34%', top: '62%' },
  { left: '54%', top: '26%' },
  { left: '72%', top: '64%' },
  { left: '88%', top: '34%' },
]

const DEMO_OPTIONS = [
  { label: 'Al-Ikhlas', hex: '#3B66F5', baseCount: 2, correct: false },
  { label: 'Al-Kawthar', hex: '#00A88F', baseCount: 14, correct: true },
  { label: 'Al-Asr', hex: '#E85D75', baseCount: 1, correct: false },
  { label: 'Al-Fil', hex: '#F4A62A', baseCount: 1, correct: false },
]

export function MentimeterHeroShowcase() {
  const [tab, setTab] = useState<TabId>('reveal')
  const [pickedOption, setPickedOption] = useState<number | null>(null)
  const [demoLeft, setDemoLeft] = useState(15)
  const [counts, setCounts] = useState<Record<string, number>>({
    'thumbs-up': 12,
    heart: 9,
    clap: 14,
    flame: 7,
    wow: 4,
  })
  const [floating, setFloating] = useState<FloatingReaction[]>([])

  // Live gentle ticking countdown while on the playable Live Question stage
  useEffect(() => {
    if (tab !== 'question') return
    setDemoLeft(15)
    const timer = setInterval(() => {
      setDemoLeft(prev => (prev <= 1 ? 15 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [tab])

  const bump = (id: string, color: string) => {
    setCounts(prev => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }))
    const uid = `${id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const left = 18 + Math.random() * 64
    setFloating(prev => [...prev.slice(-9), { uid, id, color, left }])
    setTimeout(() => {
      setFloating(prev => prev.filter(item => item.uid !== uid))
    }, 2600)
  }

  const totalVotes = DEMO_OPTIONS.reduce(
    (sum, o, idx) => sum + o.baseCount + (pickedOption === idx ? 1 : 0),
    0
  )
  const maxVotes = Math.max(
    ...DEMO_OPTIONS.map((o, idx) => o.baseCount + (pickedOption === idx ? 1 : 0))
  )
  const dashOffset = Math.round(213.6 * (1 - demoLeft / 15))

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_28px_70px_-34px_rgba(16,24,40,0.2)]">
      {/* Live Floating Reaction Bubbles */}
      <div
        className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
        aria-hidden="true"
      >
        {floating.map(r => (
          <span
            key={r.uid}
            className="reaction-bubble absolute bottom-14 flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white shadow-md"
            style={{ left: `${r.left}%`, color: r.color }}
          >
            <FlatReactionIcon id={r.id} className="h-4.5 w-4.5" />
          </span>
        ))}
      </div>

      {/* Whisper-Quiet Mentimeter Presenter Top Bar */}
      <div className="flex flex-col gap-3 border-b border-[#E5E7EB] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-xs font-medium text-[#5B6472]">
          Go to <span className="font-semibold text-[#101828]">aayahplay.com</span> and use the code{' '}
          <strong className="ml-1 font-extrabold tracking-[0.06em] text-[#101828] tabular-nums">
            482 910
          </strong>
        </p>

        <div
          className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-lg border border-[#E5E7EB] bg-[#F7F7F5] p-1"
          role="tablist"
          aria-label="Preview game stages"
        >
          {TABS.map(t => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`shrink-0 cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all sm:px-3 ${
                  active
                    ? 'bg-[#3B66F5] text-white shadow-sm'
                    : 'text-[#5B6472] hover:bg-white hover:text-[#101828]'
                }`}
              >
                <span className="mr-1 opacity-70">{t.step}</span>
                <span>{t.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Open Scandinavian Stage Canvas */}
      <div key={tab} className="stage-enter bg-white p-5 sm:p-9">
        {tab === 'lobby' && (
          <div className="mx-auto max-w-4xl">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold tracking-[0.14em] text-[#3B66F5] uppercase">
                  Mixed · All 14 Formats
                </p>
                <h3 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-4xl">
                  Waiting for players…
                </h3>
                <p className="mt-1.5 text-xs text-[#5B6472] sm:text-sm">
                  Scan the QR code or enter <strong className="tabular-nums text-[#101828]">482 910</strong> at aayahplay.com
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F2F6] px-3.5 py-1.5 text-xs font-bold text-[#101828] tabular-nums">
                <FlatUsersIcon className="h-3.5 w-3.5 opacity-80" />
                5 / 200 ready
              </span>
            </div>

            {/* Scattered Dancing Flat-Illustrated Characters (desktop) + Clean Wrap (mobile) */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-4 py-4 sm:hidden">
              {SAMPLE_PLAYERS.map((p, idx) => (
                <div
                  key={`m-${p.name}`}
                  className={`${idx % 2 === 0 ? 'menti-dance-a' : 'menti-dance-b'} flex flex-col items-center gap-1.5`}
                  style={
                    {
                      '--dance-dur': `${(3.5 + (idx % 3) * 0.6).toFixed(2)}s`,
                      '--dance-delay': `-${(idx * 0.55).toFixed(2)}s`,
                    } as React.CSSProperties
                  }
                >
                  <PlayerAvatar
                    avatarId={p.avatar}
                    size="md"
                    className="shadow-md ring-2 ring-white"
                  />
                  <span className="rounded-full bg-[#F7F7F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#101828] shadow-sm">
                    {p.name}
                  </span>
                </div>
              ))}
            </div>
            <div className="relative mt-6 hidden h-64 w-full sm:block">
              {SAMPLE_PLAYERS.map((p, idx) => {
                const pos = SCATTER_POS[idx] ?? SCATTER_POS[0]
                const dance = idx % 2 === 0 ? 'menti-dance-a' : 'menti-dance-b'
                return (
                  <div
                    key={p.name}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: pos.left, top: pos.top }}
                  >
                    <div
                      className={`${dance} flex flex-col items-center gap-1.5`}
                      style={
                        {
                          '--dance-dur': `${(3.5 + (idx % 3) * 0.6).toFixed(2)}s`,
                          '--dance-delay': `-${(idx * 0.55).toFixed(2)}s`,
                        } as React.CSSProperties
                      }
                    >
                      <PlayerAvatar
                        avatarId={p.avatar}
                        size="lg"
                        className="shadow-md ring-2 ring-white"
                      />
                      <span className="rounded-full bg-[#F7F7F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#101828] shadow-sm">
                        {p.name}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {tab === 'question' && (
          <div className="mx-auto max-w-4xl space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold tracking-[0.14em] text-[#8C94A2] uppercase">
                  Question 3 of 10 · Ayah &amp; Meaning
                </p>
                <h3 className="mt-1.5 text-xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-3xl">
                  Which Surah is this Ayah from?
                </h3>
              </div>
              <div
                className="relative flex h-16 w-16 shrink-0 items-center justify-center sm:h-20 sm:w-20"
                aria-hidden="true"
              >
                <svg className="h-full w-full -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    strokeWidth="5"
                    className="fill-[#F7F7F5] stroke-[#E5E7EB]"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke="#3B66F5"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray="213.6"
                    strokeDashoffset={dashOffset}
                    className="transition-[stroke-dashoffset] duration-700 ease-linear"
                  />
                </svg>
                <span className="absolute text-xl font-extrabold text-[#101828] tabular-nums sm:text-2xl">
                  {demoLeft}
                </span>
              </div>
            </div>

            {/* Open-canvas Arabic verse rendered in Scheherazade New */}
            <div className="py-2 text-center">
              <p
                dir="rtl"
                className="font-arabic text-3xl leading-[1.8] text-[#101828] sm:text-5xl"
              >
                إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ
              </p>
              <p className="mt-2 text-sm text-[#5B6472] sm:text-base">
                “Indeed, We have granted you abundance.”
              </p>
            </div>

            {/* Playable Option Buttons */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {DEMO_OPTIONS.map((opt, idx) => {
                  const picked = pickedOption === idx
                  const showOutcome = pickedOption !== null
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setPickedOption(idx)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-4 py-3.5 text-sm font-bold transition-all duration-150 hover:-translate-y-0.5 active:scale-95 ${
                        picked
                          ? 'text-white shadow-md'
                          : showOutcome && opt.correct
                            ? 'bg-[#D1FAE5] text-[#065F46] ring-2 ring-[#00A88F]'
                            : 'bg-[#F7F7F5] text-[#101828] hover:bg-[#EFEFEA]'
                      } ${showOutcome && !picked && !opt.correct ? 'opacity-55' : ''}`}
                      style={picked ? { backgroundColor: opt.correct ? '#00A88F' : '#E85D75' } : undefined}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: picked ? '#FFFFFF' : opt.hex }}
                        />
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {showOutcome && opt.correct && (
                        <FlatCheckIcon className="h-4 w-4 shrink-0" />
                      )}
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {pickedOption === null ? (
                  <span className="font-medium text-[#667085]">
                    Tap an answer above to try it live
                  </span>
                ) : (
                  <>
                    <span
                      className={`menti-hero-rise font-bold ${
                        DEMO_OPTIONS[pickedOption]?.correct
                          ? 'text-[#00A88F]'
                          : 'text-[#E85D75]'
                      }`}
                    >
                      {DEMO_OPTIONS[pickedOption]?.correct
                        ? 'Correct! +940 pts'
                        : 'Close! Al-Kawthar is the answer'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('reveal')}
                      className="cursor-pointer font-bold text-[#3B66F5] hover:underline"
                    >
                      Watch Vote Reveal →
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'reveal' && (
          <div className="mx-auto max-w-4xl space-y-5">
            <div>
              <p className="text-[11px] font-bold tracking-[0.14em] text-[#8C94A2] uppercase">
                Question 3 of 10 · Results · {totalVotes} responses
              </p>
              <h3 className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-3xl">
                Which Surah is this Ayah from?
              </h3>
            </div>

            {/* Iconic Mentimeter Hairline-Baseline Vertical Columns */}
            <div>
              <div className="grid h-44 grid-cols-4 items-end gap-2 px-1 sm:h-56 sm:gap-10 sm:px-6">
                {DEMO_OPTIONS.map((col, idx) => {
                  const count = col.baseCount + (pickedOption === idx ? 1 : 0)
                  const pct = Math.max(12, Math.round((count / maxVotes) * 86))
                  return (
                    <div
                      key={col.label}
                      className="flex h-full flex-col items-center justify-end gap-1.5"
                    >
                      {col.correct ? (
                        <span className="menti-badge-pop flex h-7 w-7 items-center justify-center rounded-full bg-[#00A88F] text-white shadow-sm">
                          <FlatCheckIcon className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="h-7" />
                      )}
                      <span
                        className={`text-lg font-extrabold tabular-nums sm:text-2xl ${
                          col.correct ? 'text-[#101828]' : 'text-[#101828] opacity-35'
                        }`}
                      >
                        {count}
                      </span>
                      <div
                        className={`menti-bar-grow w-full rounded-t-md ${col.correct ? '' : 'opacity-35'}`}
                        style={
                          {
                            height: `${pct}%`,
                            backgroundColor: col.hex,
                            '--bar-delay': `${idx * 90}ms`,
                          } as React.CSSProperties
                        }
                      />
                    </div>
                  )
                })}
              </div>
              <div className="h-[2px] w-full bg-[#E5E7EB]" />
              <div className="mt-2.5 grid grid-cols-4 gap-2 px-1 text-center text-[11px] font-bold sm:gap-10 sm:px-6 sm:text-sm">
                {DEMO_OPTIONS.map(col => (
                  <span
                    key={col.label}
                    className={col.correct ? 'text-[#00A88F]' : 'text-[#5B6472] opacity-60'}
                  >
                    {col.label}
                  </span>
                ))}
              </div>
            </div>

            <p className="text-center text-xs text-[#5B6472] sm:text-sm">
              <strong className="text-[#00A88F]">Surah Al-Kawthar (108:1):</strong>{' '}
              <span dir="rtl" className="font-arabic text-[1.22em] text-[#101828]">
                إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ
              </span>{' '}
              — Shortest Surah in the Qur&apos;an (3 verses).
            </p>
          </div>
        )}

        {tab === 'leaderboard' && (
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold tracking-[0.14em] text-[#8C94A2] uppercase">
                  After Question 3 of 10
                </p>
                <h3 className="mt-0.5 text-xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-3xl">
                  Leaderboard
                </h3>
              </div>
              <span className="rounded-full bg-[#F1F2F6] px-3 py-1 text-[11px] font-bold text-[#475467]">
                Two-stage racing bars
              </span>
            </div>

            <div className="space-y-2.5">
              {SAMPLE_PLAYERS.map((p, idx) => {
                const basePct = Math.round(((p.score - p.delta) / 2680) * 100)
                const gainPct = Math.round((p.delta / 2680) * 100)
                return (
                  <div key={p.name} className="flex items-center gap-3">
                    <div className="flex w-24 shrink-0 items-center gap-1.5 min-[400px]:w-28 sm:w-40 sm:gap-2">
                      <span className="w-4 text-right text-xs font-bold text-[#8C94A2] tabular-nums">
                        {idx + 1}
                      </span>
                      <PlayerAvatar avatarId={p.avatar} size="xs" />
                      <span className="truncate text-xs font-bold text-[#101828] sm:text-sm">
                        {p.name}
                      </span>
                    </div>
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <div className="flex h-6 flex-1 items-center overflow-hidden rounded-full bg-[#F1F2F6]">
                        <div
                          className="menti-hbar-grow flex h-full items-center"
                          style={
                            {
                              width: `${basePct + gainPct}%`,
                              '--bar-delay': `${idx * 70}ms`,
                            } as React.CSSProperties
                          }
                        >
                          <div
                            className="h-full rounded-l-full"
                            style={{
                              width: `${Math.round((basePct / Math.max(1, basePct + gainPct)) * 100)}%`,
                              backgroundColor: p.color,
                            }}
                          />
                          <div
                            className="h-full flex-1 rounded-r-full opacity-50"
                            style={{ backgroundColor: p.color }}
                          />
                        </div>
                      </div>
                      <span className="hidden rounded-full bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-bold text-[#047857] tabular-nums sm:inline">
                        +{p.delta}
                      </span>
                      <span className="w-12 text-right text-xs font-extrabold text-[#101828] tabular-nums sm:w-14 sm:text-sm">
                        {p.score.toLocaleString()}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Flat Reaction Footer Strip */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] bg-[#FAF9F6] px-4 py-3 sm:px-6">
        <span className="text-xs font-semibold text-[#667085]">
          Tap a reaction to send it live:
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {FLAT_REACTIONS.map(r => (
            <button
              key={r.id}
              type="button"
              onClick={() => bump(r.id, r.color)}
              aria-label={r.label}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-bold text-[#101828] transition-all hover:scale-105 hover:border-[#3B66F5] active:scale-90"
            >
              <span style={{ color: r.color }}>
                <FlatReactionIcon id={r.id} className="h-3.5 w-3.5" />
              </span>
              <span className="text-[#475467] tabular-nums">{counts[r.id]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
