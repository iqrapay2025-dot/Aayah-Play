'use client'

import { useEffect, useMemo, useState } from 'react'
import { PlayerAvatar } from '@/components/Avatars'
import { FlatCrownIcon, FlatFastIcon } from '@/components/FlatIcons'
import { TeamId } from '@/lib/game/session'

export type LeaderboardEntry = {
  id: string
  name: string
  avatar: string
  team?: TeamId | null
  score: number
  prevScore: number
  delta: number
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

const ROW_HEIGHT = 78
const ROW_GAP = 10
const SLOT = ROW_HEIGHT + ROW_GAP

/**
 * Authentic 4-beat Mentimeter animated leaderboard:
 * 1. T+0.0s: Baseline positions sorted by previous scores
 * 2. T+0.55s: Two-stage bar growth (base + gain segment) & rolling number count-up
 * 3. T+1.35s: Smooth vertical translateY rank-overtake glide to new standings
 * 4. T+1.75s: #1 tilted crown highlight, rank carets, and Fastest Responder badge
 */
export function MentimeterLeaderboard({
  board,
  fastestId,
  myId,
  teamMode,
  teamBoard,
}: {
  board: LeaderboardEntry[]
  fastestId?: string | null
  myId?: string
  teamMode?: boolean
  teamBoard?: TeamLeaderboardEntry[]
}) {
  const [stage, setStage] = useState<'baseline' | 'grow' | 'reorder' | 'highlight'>('baseline')
  const [tickProgress, setTickProgress] = useState(0)

  const top = useMemo(() => board.slice(0, 10), [board])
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

    const tGrow = setTimeout(() => setStage('grow'), 480)
    const tReorder = setTimeout(() => setStage('reorder'), 1350)
    const tHighlight = setTimeout(() => setStage('highlight'), 1750)

    let raf = 0
    const tRollStart = setTimeout(() => {
      const start = performance.now()
      const dur = 820
      const step = (now: number) => {
        const p = Math.min(1, (now - start) / dur)
        const eased = 1 - Math.pow(1 - p, 3)
        setTickProgress(eased)
        if (p < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }, 480)

    return () => {
      clearTimeout(tGrow)
      clearTimeout(tReorder)
      clearTimeout(tHighlight)
      clearTimeout(tRollStart)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [top.length])

  const myRank = myId ? board.findIndex(p => p.id === myId) + 1 : 0
  const myEntry = myId ? board.find(p => p.id === myId) : undefined
  const isReordered = stage === 'reorder' || stage === 'highlight'
  const showGrowth = stage === 'grow' || isReordered
  const showHighlight = stage === 'highlight'
  const totalHeight = Math.max(ROW_HEIGHT, top.length * SLOT - ROW_GAP)

  return (
    <div className="space-y-5">
      {/* Team Standings when Team Mode is active */}
      {teamMode && teamBoard && teamBoard.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {teamBoard.map((tb, idx) => (
            <div
              key={tb.id}
              className="rounded-xl border border-[#E4E7EC] bg-white p-4 text-center"
              style={{ borderTopWidth: '4px', borderTopColor: tb.color }}
            >
              <p
                className="text-[11px] font-bold tracking-wider uppercase"
                style={{ color: tb.text }}
              >
                #{idx + 1} · {tb.label}
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#101828] tabular-nums">
                {tb.score.toLocaleString()} pts
              </p>
              <p className="text-[11px] font-medium text-[#667085]">
                {tb.members} {tb.members === 1 ? 'player' : 'players'}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Main Mentimeter Animated Bar Leaderboard */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 sm:p-6">
        <div
          className="relative w-full"
          style={{ height: `${totalHeight}px` }}
        >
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
                  height: `${ROW_HEIGHT}px`,
                  transform: `translateY(${displayRank * SLOT}px)`,
                }}
                className={`rank-glide absolute inset-x-0 top-0 flex items-center gap-2.5 rounded-xl border px-3 sm:gap-3.5 sm:px-4 ${
                  isMe
                    ? 'border-[#196CFF] bg-[#EEF4FF]'
                    : isLeader && showHighlight
                      ? 'border-[#F5A623] bg-[#FFFBEB]'
                      : 'border-[#E4E7EC] bg-[#FAF9F6]'
                }`}
              >
                {/* Rank Badge + Crown for #1 */}
                <div className="relative flex w-8 shrink-0 flex-col items-center justify-center sm:w-10">
                  {isLeader && showHighlight && (
                    <span className="animate-crown absolute -top-4 text-[#D97706]">
                      <FlatCrownIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                    </span>
                  )}
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums sm:h-8 sm:w-8 ${
                      newRank === 0
                        ? 'bg-[#F5A623] text-[#101828]'
                        : newRank === 1
                          ? 'bg-[#196CFF] text-white'
                          : newRank === 2
                            ? 'bg-[#FF5A5F] text-white'
                            : 'bg-white text-[#101828] border border-[#E4E7EC]'
                    }`}
                  >
                    {displayRank + 1}
                  </span>
                </div>

                <PlayerAvatar avatarId={p.avatar} size="sm" />

                {/* Name + Two-Stage Score Bar */}
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                      <span className="truncate text-sm font-extrabold text-[#101828] sm:text-base">
                        {p.name}
                      </span>
                      {isMe && (
                        <span className="hidden rounded-full bg-[#196CFF] px-2 py-0.5 text-[10px] font-bold text-white uppercase sm:inline">
                          You
                        </span>
                      )}
                      {isFastest && showHighlight && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#101828] px-2 py-0.5 text-[10px] font-bold text-[#F5A623] uppercase">
                          <FlatFastIcon className="h-3 w-3" />
                          <span className="hidden sm:inline">Fastest</span>
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 tabular-nums sm:gap-2">
                      {showHighlight && rankDelta !== 0 && (
                        <span
                          className={`text-[11px] font-extrabold ${
                            rankDelta > 0 ? 'text-[#0F9D7A]' : 'text-[#D92D20]'
                          }`}
                        >
                          {rankDelta > 0 ? `▲${rankDelta}` : `▼${Math.abs(rankDelta)}`}
                        </span>
                      )}
                      {showGrowth && p.delta > 0 && (
                        <span className="rounded bg-[#D1FAE5] px-1.5 py-0.5 text-[11px] font-extrabold text-[#047857]">
                          +{p.delta}
                        </span>
                      )}
                      <span className="text-sm font-extrabold text-[#101828] sm:text-base">
                        {displayedScore.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Dual-Segment Bar: Baseline + Growth */}
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#E4E7EC]">
                    <div
                      className={`bar-animate h-full ${barBaseColor}`}
                      style={{ width: `${basePct}%` }}
                    />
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

        {/* Outside Top 10 Personal Callout */}
        {myEntry && myRank > 10 && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-[#196CFF] bg-[#EEF4FF] px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-extrabold text-[#196CFF] tabular-nums">
                #{myRank}
              </span>
              <PlayerAvatar avatarId={myEntry.avatar} size="xs" />
              <span className="text-sm font-bold text-[#101828]">{myEntry.name} (You)</span>
            </div>
            <span className="text-sm font-extrabold text-[#101828] tabular-nums">
              {myEntry.score.toLocaleString()} pts
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
