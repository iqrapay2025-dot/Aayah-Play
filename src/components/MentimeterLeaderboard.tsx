'use client'

import { useEffect, useMemo, useState } from 'react'
import { PlayerAvatar } from '@/components/Avatars'
import { FlatFastIcon, FlatReactionIcon } from '@/components/FlatIcons'
import { TeamId } from '@/lib/game/session'

export type LeaderboardEntry = {
  id: string
  name: string
  avatar: string
  team?: TeamId | null
  score: number
  prevScore: number
  delta: number
  streak?: number
  bestStreak?: number
  correctCount?: number
  avgTimeSec?: number | null
}

export type TeamLeaderboardEntry = {
  id: TeamId
  label: string
  color: string
  soft: string
  text: string
  score: number
  members: number
}

const MENTI_BAR_COLORS = [
  '#3B66F5',
  '#E85D75',
  '#7C5CFA',
  '#00A88F',
  '#F4A62A',
  '#2563EB',
  '#10B981',
  '#D97706',
]

/**
 * Open Scandinavian Mentimeter-style two-stage racing horizontal leaderboard.
 * Stage 1: lighter-tinted +delta segment extends while scores count up.
 * Stage 2: rows FLIP-slide vertically into updated rankings.
 */
export function MentimeterLeaderboard({
  board,
  fastestId,
  myId,
  teamMode,
  teamBoard,
  compact = false,
  isDark = false,
  roundIndex = 0,
  totalRounds = 1,
}: {
  board: LeaderboardEntry[]
  fastestId?: string | null
  myId?: string
  teamMode?: boolean
  teamBoard?: TeamLeaderboardEntry[]
  compact?: boolean
  isDark?: boolean
  roundIndex?: number
  totalRounds?: number
}) {
  const [stage, setStage] = useState<'baseline' | 'grow' | 'reorder' | 'highlight'>('baseline')
  const [tickProgress, setTickProgress] = useState(0)

  const rowHeight = compact ? 44 : 52
  const rowGap = compact ? 6 : 8
  const slot = rowHeight + rowGap

  const top = board
  const maxScore = useMemo(
    () => Math.max(1000, ...top.map(p => p.score)),
    [top]
  )

  const prevRankMap = useMemo(() => {
    const sorted = [...top].sort((a, b) => b.prevScore - a.prevScore || a.name.localeCompare(b.name))
    const map = new Map<string, number>()
    sorted.forEach((p, idx) => map.set(p.id, idx))
    return map
  }, [top])

  const newRankMap = useMemo(() => {
    const map = new Map<string, number>()
    top.forEach((p, idx) => map.set(p.id, idx))
    return map
  }, [top])

  useEffect(() => {
    setStage('baseline')
    setTickProgress(0)

    const tGrow = setTimeout(() => setStage('grow'), 420)
    const tReorder = setTimeout(() => setStage('reorder'), 1250)
    const tHighlight = setTimeout(() => setStage('highlight'), 1650)

    let raf = 0
    const tRollStart = setTimeout(() => {
      const start = performance.now()
      const dur = 800
      const step = (now: number) => {
        const p = Math.min(1, (now - start) / dur)
        const eased = 1 - Math.pow(1 - p, 3)
        setTickProgress(eased)
        if (p < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }, 420)

    return () => {
      clearTimeout(tGrow)
      clearTimeout(tReorder)
      clearTimeout(tHighlight)
      clearTimeout(tRollStart)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [top.length, roundIndex])

  const isReordered = stage === 'reorder' || stage === 'highlight'
  const showGrowth = stage === 'grow' || isReordered
  const showHighlight = stage === 'highlight'
  const totalHeight = Math.max(rowHeight, top.length * slot - rowGap)
  const periodPct =
    totalRounds > 0 ? Math.min(100, Math.round(((roundIndex + 1) / totalRounds) * 100)) : 0

  return (
    <div className={compact ? 'flex min-h-0 flex-1 flex-col gap-3' : 'space-y-4'}>
      {/* Team Standings when Team Mode is active */}
      {teamMode && teamBoard && teamBoard.length > 0 && (
        <div
          className={`grid gap-2.5 ${
            teamBoard.length === 2
              ? 'grid-cols-2'
              : teamBoard.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {teamBoard.map((tb, idx) => (
            <div
              key={tb.id}
              className={`rounded-xl border text-center ${
                compact ? 'px-3 py-2' : 'p-3.5'
              } ${
                isDark
                  ? 'border-white/10 bg-[#181F3A] text-white'
                  : 'border-[#E5E7EB] bg-white text-[#101828]'
              }`}
              style={{ borderTopWidth: '3px', borderTopColor: tb.color }}
            >
              <p
                className="text-[10px] font-bold tracking-wider uppercase"
                style={{ color: isDark ? '#CBD5E1' : tb.text }}
              >
                #{idx + 1} · {tb.label}
              </p>
              <p className={`${compact ? 'text-base' : 'mt-0.5 text-xl'} font-extrabold tabular-nums`}>
                {tb.score.toLocaleString()} pts
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Open Mentimeter Racing Horizontal Bar Stage */}
      <div
        className={`rounded-2xl border ${
          compact ? 'flex min-h-0 flex-1 flex-col p-3.5 sm:p-6' : 'p-3.5 sm:p-7'
        } ${
          isDark
            ? 'border-white/12 bg-[#11162B] text-[#F8FAFC]'
            : 'border-[#E5E7EB] bg-white text-[#101828]'
        }`}
      >
        {/* Minimal Period Progress Hairline */}
        <div className={`${compact ? 'mb-3 shrink-0' : 'mb-5'} flex items-center gap-2 sm:gap-3`}>
          <span
            className={`shrink-0 text-[11px] font-bold tracking-wider uppercase ${
              isDark ? 'text-[#8B97B8]' : 'text-[#667085]'
            }`}
          >
            <span className="sm:hidden">R{roundIndex + 1}/{totalRounds}</span>
            <span className="hidden sm:inline">Period · Round {roundIndex + 1} / {totalRounds}</span>
          </span>
          <div className={`h-1 flex-1 overflow-hidden rounded-full ${isDark ? 'bg-white/12' : 'bg-[#F1F2F6]'}`}>
            <div
              className="h-full rounded-full bg-[#3B66F5] transition-[width] duration-700"
              style={{ width: `${periodPct}%` }}
            />
          </div>
          <span
            className={`shrink-0 text-[11px] font-semibold tabular-nums ${
              isDark ? 'text-[#8B97B8]' : 'text-[#667085]'
            }`}
          >
            <span className="sm:hidden">{board.length} · {periodPct}%</span>
            <span className="hidden sm:inline">
              All {board.length} {board.length === 1 ? 'player' : 'players'} · {periodPct}%
            </span>
          </span>
        </div>

        <div
          className={
            compact
              ? 'min-h-0 flex-1 overflow-y-auto pr-1'
              : board.length > 10
                ? 'max-h-[68vh] overflow-y-auto pr-1'
                : ''
          }
        >
          <div className="relative w-full" style={{ height: `${totalHeight}px` }}>
            {top.map((p, origIdx) => {
              const oldRank = prevRankMap.get(p.id) ?? 0
              const newRank = newRankMap.get(p.id) ?? 0
              const displayRank = isReordered ? newRank : oldRank
              const rankDelta = oldRank - newRank
              const isMe = p.id === myId
              const isFastest = Boolean(fastestId && p.id === fastestId)

              const basePct = p.prevScore > 0 ? Math.max(8, (p.prevScore / maxScore) * 100) : 0
              const fullPct = p.score > 0 ? Math.max(10, (p.score / maxScore) * 100) : 4
              const gainPct = Math.max(0, fullPct - basePct)
              const displayedScore = Math.round(
                p.prevScore + (p.score - p.prevScore) * tickProgress
              )

              const colorHex =
                newRank === 0
                  ? '#3B66F5'
                  : MENTI_BAR_COLORS[origIdx % MENTI_BAR_COLORS.length]

              return (
                <div
                  key={p.id}
                  style={{
                    height: `${rowHeight}px`,
                    transform: `translateY(${displayRank * slot}px)`,
                  }}
                  className={`rank-glide absolute inset-x-0 top-0 flex items-center gap-1.5 rounded-xl px-1 sm:gap-4 sm:px-1.5 ${
                    isMe
                      ? isDark
                        ? 'bg-[#3B66F5]/18'
                        : 'bg-[#EEF4FF]/80'
                      : ''
                  }`}
                >
                  {/* Rank + Avatar + Name */}
                  <div className="flex w-24 shrink-0 items-center gap-1.5 min-[400px]:w-28 sm:w-44 sm:gap-2.5">
                    <span
                      className={`w-4 shrink-0 text-right text-xs font-bold tabular-nums ${
                        isDark ? 'text-[#8B97B8]' : 'text-[#8C94A2]'
                      }`}
                    >
                      {displayRank + 1}
                    </span>
                    <span className="shrink-0 sm:hidden">
                      <PlayerAvatar avatarId={p.avatar} size="xs" />
                    </span>
                    <span className="hidden shrink-0 sm:inline-flex">
                      <PlayerAvatar avatarId={p.avatar} size={compact ? 'xs' : 'sm'} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span
                          className={`truncate font-bold ${
                            compact ? 'text-xs sm:text-sm' : 'text-xs sm:text-sm'
                          }`}
                        >
                          {p.name}
                        </span>
                        {isMe && (
                          <span className="hidden shrink-0 rounded-full bg-[#3B66F5] px-1.5 py-0.5 text-[9px] font-bold text-white uppercase sm:inline">
                            You
                          </span>
                        )}
                      </div>
                      {showHighlight && ((p.streak ?? 0) >= 2 || isFastest) && (
                        <div className="mt-0.5 flex items-center gap-1">
                          {(p.streak ?? 0) >= 2 && (
                            <span
                              className={`inline-flex items-center gap-0.5 text-[10px] font-bold ${
                                isDark ? 'text-[#FCD34D]' : 'text-[#B45309]'
                              }`}
                            >
                              <FlatReactionIcon id="flame" className="h-2.5 w-2.5" />
                              {p.streak}
                            </span>
                          )}
                          {isFastest && (
                            <span
                              className={`inline-flex items-center gap-0.5 text-[10px] font-bold ${
                                isDark ? 'text-[#6EE7B7]' : 'text-[#047857]'
                              }`}
                            >
                              <FlatFastIcon className="h-2.5 w-2.5" />
                              <span className="hidden sm:inline">Fast</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Pill-ended Racing Horizontal Bar + Tip Score */}
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <div
                      className={`relative flex ${compact ? 'h-6' : 'h-7'} flex-1 items-center overflow-hidden rounded-full ${
                        isDark ? 'bg-white/8' : 'bg-[#F1F2F6]'
                      }`}
                    >
                      <div
                        className="bar-animate h-full rounded-l-full"
                        style={{
                          width: `${basePct}%`,
                          backgroundColor: colorHex,
                        }}
                      />
                      <div
                        className="bar-animate h-full rounded-r-full opacity-50"
                        style={{
                          width: `${showGrowth ? gainPct : 0}%`,
                          backgroundColor: colorHex,
                        }}
                      />
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                      {showHighlight && rankDelta !== 0 && (
                        <span
                          className={`hidden text-[11px] font-extrabold sm:inline ${
                            rankDelta > 0 ? 'text-[#00A88F]' : 'text-[#E85D75]'
                          }`}
                        >
                          {rankDelta > 0 ? `▲${rankDelta}` : `▼${Math.abs(rankDelta)}`}
                        </span>
                      )}
                      {showGrowth && p.delta > 0 && (
                        <span
                          className={`hidden rounded-full px-1.5 py-0.5 text-[10px] font-bold sm:inline ${
                            isDark
                              ? 'bg-[#00A88F]/20 text-[#6EE7B7]'
                              : 'bg-[#DCFCE7] text-[#047857]'
                          }`}
                        >
                          +{p.delta}
                        </span>
                      )}
                      <span
                        className={`w-12 text-right font-extrabold sm:w-14 ${
                          compact ? 'text-xs sm:text-sm' : 'text-xs sm:text-sm'
                        }`}
                      >
                        {displayedScore.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
