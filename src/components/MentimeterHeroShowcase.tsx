'use client'

import { useState } from 'react'
import { PlayerAvatar } from '@/components/Avatars'
import {
  FLAT_REACTIONS,
  FlatCheckIcon,
  FlatClueIcon,
  FlatCrownIcon,
  FlatFastIcon,
  FlatReactionIcon,
} from '@/components/FlatIcons'

type TabId = 'lobby' | 'question' | 'reveal' | 'leaderboard'

const TABS: { id: TabId; step: string; label: string }[] = [
  { id: 'lobby', step: '01', label: 'Waiting Room' },
  { id: 'question', step: '02', label: 'Live Question' },
  { id: 'reveal', step: '03', label: 'Vote Reveal' },
  { id: 'leaderboard', step: '04', label: 'Leaderboard' },
]

const SAMPLE_PLAYERS = [
  { name: 'Amina', avatar: 'compass', score: 940, delta: 940 },
  { name: 'Yusuf', avatar: 'lantern', score: 860, delta: 860 },
  { name: 'Zayd', avatar: 'book', score: 790, delta: 790 },
  { name: 'Hana', avatar: 'wave', score: 720, delta: 720 },
  { name: 'Bilal', avatar: 'peak', score: 680, delta: 680 },
]

export function MentimeterHeroShowcase() {
  const [tab, setTab] = useState<TabId>('reveal')
  const [counts, setCounts] = useState<Record<string, number>>({
    'thumbs-up': 12,
    heart: 9,
    clap: 14,
    flame: 7,
    wow: 4,
  })

  const bump = (id: string) => {
    setCounts(prev => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }))
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#D0D5DD] bg-white shadow-[0_24px_60px_-34px_rgba(16,24,40,0.22)]">
      {/* Presenter Window Top Bar */}
      <div className="flex flex-col gap-3 border-b border-[#E4E7EC] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF5A5F]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#F5A623]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#0F9D7A]" />
          <span className="ml-2 text-xs font-semibold text-[#475467]">
            Join at aayahplay · Code <strong className="text-[#101828] tabular-nums">482 910</strong>
          </span>
        </div>

        <div
          className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[#E4E7EC] bg-[#FAF9F6] p-1"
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
                className={`shrink-0 rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3 ${
                  active
                    ? 'bg-[#101828] text-white'
                    : 'text-[#475467] hover:bg-white hover:text-[#101828]'
                }`}
              >
                <span className="mr-1 opacity-70">{t.step}</span>
                <span>{t.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Stage Body */}
      <div key={tab} className="stage-enter bg-[#FAF9F6] p-4 sm:p-8">
        {tab === 'lobby' && (
          <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-12 md:gap-6">
            <div className="rounded-xl bg-[#196CFF] p-6 text-center text-white md:col-span-5">
              <p className="text-[11px] font-bold tracking-[0.16em] text-[#DBEAFE] uppercase">
                Room Code
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-[0.08em] tabular-nums sm:text-4xl">
                482 910
              </p>
              <p className="mt-3 text-xs font-medium text-[#EFF6FF]">
                Scan QR or visit aayahplay to join
              </p>
            </div>

            <div className="md:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-bold text-[#101828]">Players joined</p>
                <span className="rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-bold text-[#047857] tabular-nums">
                  5 / 50 ready
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                {SAMPLE_PLAYERS.map(p => (
                  <div
                    key={p.name}
                    className="flex flex-col items-center rounded-xl border border-[#E4E7EC] bg-white px-2 py-3 text-center"
                  >
                    <PlayerAvatar avatarId={p.avatar} size="md" />
                    <span className="mt-2 truncate text-xs font-semibold text-[#101828]">
                      {p.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'question' && (
          <div className="mx-auto max-w-2xl space-y-4 sm:space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="rounded-full bg-[#101828] px-3 py-1 text-white">
                Question 1 / 5
              </span>
              <span className="text-[#475467] tabular-nums">4 / 5 answered</span>
              <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-[#92400E] tabular-nums">
                14s left
              </span>
            </div>

            <div className="rounded-xl border border-[#E4E7EC] bg-white px-6 py-7 text-center">
              <p className="text-[11px] font-bold tracking-[0.14em] text-[#196CFF] uppercase">
                Combine the clues — which Surah is this?
              </p>
              <div className="mt-4 flex items-center justify-center gap-3 text-[#101828]">
                {['ant', 'crown', 'bird'].map((k, idx) => (
                  <span key={k} className="flex items-center gap-3">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] text-[#196CFF]">
                      <FlatClueIcon clue={k} className="h-8 w-8" />
                    </span>
                    {idx < 2 && <span className="text-xl font-extrabold text-[#196CFF]">+</span>}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {[
                { key: 'A', label: 'An-Nahl', badge: 'bg-[#196CFF] text-white', active: false },
                { key: 'B', label: 'An-Naml', badge: 'bg-[#FF5A5F] text-white', active: true },
                { key: 'C', label: 'Al-Fil', badge: 'bg-[#0F9D7A] text-white', active: false },
                { key: 'D', label: 'Al-Qamar', badge: 'bg-[#F5A623] text-[#101828]', active: false },
              ].map(opt => (
                <div
                  key={opt.key}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-sm font-bold ${
                    opt.active
                      ? 'border-[#101828] bg-[#101828] text-white'
                      : 'border-[#E4E7EC] bg-white text-[#101828]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold ${opt.badge}`}
                    >
                      {opt.key}
                    </span>
                    <span>{opt.label}</span>
                  </span>
                  {opt.active && (
                    <span className="text-[10px] font-bold tracking-wide text-[#D1FAE5] uppercase">
                      Locked
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'reveal' && (
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#0F9D7A]">
                  <FlatClueIcon clue="ant" className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-[11px] font-bold tracking-[0.14em] text-[#0F9D7A] uppercase">
                    Answer Revealed
                  </p>
                  <p className="text-base font-extrabold text-[#101828] sm:text-lg">
                    An-Naml — 78% answered correctly
                  </p>
                </div>
              </div>
              <span className="rounded-lg bg-[#0F9D7A] px-3.5 py-2 text-xs font-bold text-white tabular-nums">
                +940 pts
              </span>
            </div>

            {/* Mentimeter Vertical Column Bar Chart */}
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <div className="grid h-44 grid-cols-4 items-end gap-3 border-b-2 border-[#E4E7EC] px-2 sm:gap-6">
                {[
                  { label: 'An-Nahl', count: 2, pct: 22, color: 'bg-[#196CFF]', correct: false },
                  { label: 'An-Naml', count: 14, pct: 92, color: 'bg-[#0F9D7A]', correct: true },
                  { label: 'Al-Fil', count: 1, pct: 12, color: 'bg-[#FF5A5F]', correct: false },
                  { label: 'Al-Qamar', count: 1, pct: 12, color: 'bg-[#F5A623]', correct: false },
                ].map(col => (
                  <div key={col.label} className="flex h-full flex-col items-center justify-end gap-1.5">
                    <span className="flex items-center gap-1 text-xs font-extrabold text-[#101828] tabular-nums">
                      {col.correct && (
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0F9D7A] text-white">
                          <FlatCheckIcon className="h-2.5 w-2.5" />
                        </span>
                      )}
                      {col.count}
                    </span>
                    <div
                      className={`w-full max-w-[72px] rounded-t-lg ${col.color}`}
                      style={{ height: `${col.pct}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2.5 grid grid-cols-4 gap-3 text-center text-xs font-bold sm:gap-6">
                {['An-Nahl', 'An-Naml', 'Al-Fil', 'Al-Qamar'].map((label, idx) => (
                  <span key={label} className={idx === 1 ? 'text-[#0F9D7A]' : 'text-[#475467]'}>
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'leaderboard' && (
          <div className="mx-auto max-w-2xl rounded-xl border border-[#E4E7EC] bg-white p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#101828]">Top Standings · After Q1</p>
              <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#92400E]">
                Two-stage animation
              </span>
            </div>
            <div className="space-y-2.5">
              {SAMPLE_PLAYERS.slice(0, 4).map((p, idx) => (
                <div key={p.name} className="flex items-center gap-3">
                  <div className="relative flex w-7 shrink-0 flex-col items-center">
                    {idx === 0 && (
                      <span className="absolute -top-3 text-[#D97706]">
                        <FlatCrownIcon className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                        idx === 0
                          ? 'bg-[#F5A623] text-[#101828]'
                          : idx === 1
                            ? 'bg-[#196CFF] text-white'
                            : idx === 2
                              ? 'bg-[#FF5A5F] text-white'
                              : 'bg-[#F4F1EA] text-[#101828]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  </div>
                  <PlayerAvatar avatarId={p.avatar} size="xs" />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="flex items-center gap-1.5 truncate text-[#101828]">
                        <span>{p.name}</span>
                        {idx === 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#101828] px-1.5 py-0.5 text-[9px] font-bold text-[#F5A623] uppercase">
                            <FlatFastIcon className="h-2.5 w-2.5" />
                            Fastest
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        <span className="mr-1.5 rounded bg-[#D1FAE5] px-1.5 py-0.5 text-[10px] text-[#047857]">
                          +{p.delta}
                        </span>
                        <span className="text-[#101828]">{p.score} pts</span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F4F1EA]">
                      <div
                        className={`h-full rounded-full ${
                          idx === 0
                            ? 'bg-[#F5A623]'
                            : idx === 1
                              ? 'bg-[#196CFF]'
                              : idx === 2
                                ? 'bg-[#FF5A5F]'
                                : 'bg-[#0F9D7A]'
                        }`}
                        style={{ width: `${Math.round((p.score / 940) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Flat Reaction Footer Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] bg-white px-4 py-3 sm:px-6">
        <span className="text-xs font-semibold text-[#667085]">
          Live audience reactions:
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {FLAT_REACTIONS.map(r => (
            <button
              key={r.id}
              type="button"
              onClick={() => bump(r.id)}
              aria-label={r.label}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-[#FAF9F6] px-2.5 py-1 text-xs font-bold text-[#101828] transition-all hover:scale-105 hover:border-[#196CFF] hover:bg-[#EEF4FF] active:scale-95"
            >
              <span style={{ color: r.color }}>
                <FlatReactionIcon id={r.id} className="h-3.5 w-3.5" />
              </span>
              <span className="tabular-nums text-[#475467]">{counts[r.id]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
