'use client'

import { useEffect, useMemo, useState } from 'react'
import { PlayerAvatar } from '@/components/Avatars'
import { FlatCrownIcon, FlatFastIcon, FlatReactionIcon } from '@/components/FlatIcons'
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

/**
 * Authentic 4-beat Mentimeter animated leaderboard with optional compact
 * single-viewport fullscreen mode, streak badges, and round progress period.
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

  const rowHeight = compact ? 54 : 76
  const rowGap = compact ? 7 : 10
  const slot = rowHeight + rowGap
  const maxVisible = compact ? 6 : 10

  const top = useMemo(() => board.slice(0, maxVisible), [board, maxVisible])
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

  const myRank = myId ? board.findIndex(p => p.id === myId) + 1 : 0
  const myEntry = myId ? board.find(p => p.id === myId) : undefined
  const isReordered = stage === 'reorder' || stage === 'highlight'
  const showGrowth = stage === 'grow' || isReordered
  const showHighlight = stage === 'highlight'
  const totalHeight = Math.max(rowHeight, top.length * slot - rowGap)
  const periodPct =
    totalRounds > 0 ? Math.min(100, Math.round(((roundIndex + 1) / totalRounds) * 100)) : 0

  return (
    <div className={compact ? 'flex min-h-0 flex-1 flex-col gap-2.5' : 'space-y-4'}>
      {/* Team Standings when Team Mode is active */}
      {teamMode && teamBoard && teamBoard.length > 0 && (
        <div
          className={`grid gap-2 ${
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
              } ${isDark ? 'border-white/15 bg-white/10 text-white' : 'border-[#E4E7EC] bg-white text-[#101828]'}`}
              style={{ borderTopWidth: '4px', borderTopColor: tb.color }}
            >
              <p
                className="text-[10px] font-bold tracking-wider uppercase"
                style={{ color: isDark ? '#F8FAFC' : tb.text }}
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

      {/* Main Mentimeter Animated Bar Leaderboard */}
      <div
        className={`rounded-2xl border ${compact ? 'p-3 sm:p-4' : 'p-4 sm:p-6'} ${
          isDark
            ? 'border-white/15 bg-white/5 text-white'
            : 'border-[#E4E7EC] bg-white text-[#101828]'
        }`}
      >
        {/* Mentimeter Period Progress Strip */}
        <div className={`${compact ? 'mb-2.5' : 'mb-4'} flex items-center gap-3`}>
          <span
            className={`shrink-0 text-[10px] font-extrabold tracking-wider uppercase ${
              isDark ? 'text-white/75' : 'text-[#667085]'
            }`}
          >
            Period · Round {roundIndex + 1} / {totalRounds}
          </span>
          <div className={`h-1.5 flex-1 overflow-hidden rounded-full ${isDark ? 'bg-white/15' : 'bg-[#E4E7EC]'}`}>
            <div
              className="h-full rounded-full bg-[#196CFF] transition-[width] duration-700"
              style={{ width: `${periodPct}%` }}
            />
          </div>
          <span
            className={`shrink-0 text-[10px] font-extrabold tabular-nums ${
              isDark ? 'text-white/75' : 'text-[#667085]'
            }`}
          >
            {periodPct}%
          </span>
        </div>

        <div className="relative w-full" style={{ height: `${totalHeight}px` }}>
          {top.map(p => {
            const oldRank = prevRankMap.get(p.id) ?? 0
            const newRank = newRankMap.get(p.id) ?? 0
            const displayRank = isReordered ? newRank : oldRank
            const rankDelta = oldRank - newRank
            const isLeader = newRank === 0
            const isMe = p.id === myId
            const isFastest = Boolean(fastestId && p.id === fastestId)

            const basePct = p.prevScore > 0 ? Math.max(8, (p.prevScore / maxScore) * 100) : 0
            const fullPct = p.score > 0 ? Math.max(10, (p.score / maxScore) * 100) : 4
            const gainPct = Math.max(0, fullPct - basePct)
            const displayedScore = Math.round(
              p.prevScore + (p.score - p.prevScore) * tickProgress
            )

            const barBaseColor =
              newRank === 0
                ? 'bg-[#F5A623]'
                : newRank === 1
                  ? 'bg-[#196CFF]'
                  : newRank === 2
                    ? 'bg-[#FF5A5F]'
                    : 'bg-[#0F9D7A]'

            const gainColor =
              newRank === 0
                ? 'bg-[#FCD34D]'
                : newRank === 1
                  ? 'bg-[#60A5FA]'
                  : newRank === 2
                    ? 'bg-[#FCA5A5]'
                    : 'bg-[#34D399]'

            return (
              <div
                key={p.id}
                style={{
                  height: `${rowHeight}px`,
                  transform: `translateY(${displayRank * slot}px)`,
                }}
                className={`rank-glide absolute inset-x-0 top-0 flex items-center rounded-xl border ${
                  compact ? 'gap-2 px-2.5 sm:px-3' : 'gap-2.5 px-3 sm:gap-3.5 sm:px-4'
                } ${
                  isMe
                    ? 'border-[#196CFF] bg-[#EEF4FF] text-[#101828]'
                    : isLeader && showHighlight
                      ? isDark
                        ? 'border-[#F5A623] bg-[#F5A623]/15 text-white'
                        : 'border-[#F5A623] bg-[#FFFBEB] text-[#101828]'
                      : isDark
                        ? 'border-white/10 bg-white/8 text-white'
                        : 'border-[#E4E7EC] bg-[#FAF9F6] text-[#101828]'
                }`}
              >
                {/* Rank Badge + Crown */}
                <div className="relative flex w-7 shrink-0 flex-col items-center justify-center sm:w-9">
                  {isLeader && showHighlight && (
                    <span className="animate-crown absolute -top-3.5 text-[#D97706]">
                      <FlatCrownIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </span>
                  )}
                  <span
                    className={`flex items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                      compact ? 'h-6 w-6' : 'h-7 w-7 sm:h-8 sm:w-8'
                    } ${
                      newRank === 0
                        ? 'bg-[#F5A623] text-[#101828]'
                        : newRank === 1
                          ? 'bg-[#196CFF] text-white'
                          : newRank === 2
                            ? 'bg-[#FF5A5F] text-white'
                            : isDark
                              ? 'border border-white/20 bg-white/10 text-white'
                              : 'border border-[#E4E7EC] bg-white text-[#101828]'
                    }`}
                  >
                    {displayRank + 1}
                  </span>
                </div>

                <PlayerAvatar avatarId={p.avatar} size={compact ? 'xs' : 'sm'} />

                {/* Name + Two-Stage Score Bar */}
                <div className="min-w-0 flex-1">
                  <div className={`${compact ? 'mb-1' : 'mb-1.5'} flex items-center justify-between gap-2`}>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className={`truncate font-extrabold ${compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}`}>
                        {p.name}
                      </span>
                      {isMe && (
                        <span className="hidden rounded-full bg-[#196CFF] px-2 py-0.5 text-[9px] font-bold text-white uppercase sm:inline">
                          You
                        </span>
                      )}
                      {(p.streak ?? 0) >= 2 && showHighlight && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-extrabold text-[#92400E]">
                          <FlatReactionIcon id="flame" className="h-3 w-3" />
                          {p.streak}
                        </span>
                      )}
                      {isFastest && showHighlight && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#101828] px-1.5 py-0.5 text-[9px] font-bold text-[#F5A623] uppercase">
                          <FlatFastIcon className="h-2.5 w-2.5" />
                          <span className="hidden sm:inline">Fastest</span>
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                      {showHighlight && rankDelta !== 0 && (
                        <span
                          className={`text-[11px] font-extrabold ${
                            rankDelta > 0 ? 'text-[#0F9D7A]' : 'text-[#FF5A5F]'
                          }`}
                        >
                          {rankDelta > 0 ? `▲${rankDelta}` : `▼${Math.abs(rankDelta)}`}
                        </span>
                      )}
                      {showGrowth && p.delta > 0 && (
                        <span className="rounded bg-[#D1FAE5] px-1.5 py-0.5 text-[10px] font-extrabold text-[#047857]">
                          +{p.delta}
                        </span>
                      )}
                      <span className={`font-extrabold ${compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}`}>
                        {displayedScore.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Dual-Segment Bar: Baseline + Growth */}
                  <div className={`flex w-full overflow-hidden rounded-full ${compact ? 'h-2' : 'h-3'} ${isDark ? 'bg-white/15' : 'bg-[#E4E7EC]'}`}>
                    <div className={`bar-animate h-full ${barBaseColor}`} style={{ width: `${basePct}%` }} />
                    <div
                      className={`bar-animate h-full ${gainColor}`}
                      style={{ width: `${showGrowth ? gainPct : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Outside Top Visible Callout */}
        {myEntry && myRank > maxVisible && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-[#196CFF] bg-[#EEF4FF] px-3.5 py-2 text-[#101828]">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-extrabold text-[#196CFF] tabular-nums">
                #{myRank}
              </span>
              <PlayerAvatar avatarId={myEntry.avatar} size="xs" />
              <span className="text-xs font-bold">{myEntry.name} (You)</span>
            </div>
            <span className="text-xs font-extrabold tabular-nums">
              {myEntry.score.toLocaleString()} pts
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
