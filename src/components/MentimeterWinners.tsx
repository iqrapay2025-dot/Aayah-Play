'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { PlayerAvatar } from '@/components/Avatars'
import { ConfettiBurst } from '@/components/ConfettiBurst'
import { FlatCheckIcon, FlatCrownIcon, FlatFastIcon } from '@/components/FlatIcons'
import {
  LeaderboardEntry,
  TeamLeaderboardEntry,
} from '@/components/MentimeterLeaderboard'
import { PresenterTheme } from '@/lib/game/themes'

export type RoomStats = {
  overallAccuracy: number
  totalResponses: number
  toughestQuestionIndex: number | null
  toughestQuestionPrompt: string | null
  toughestQuestionPct: number | null
}

export type MissedQuestionItem = {
  q: number
  prompt: string
  arabic: string | null
  translation: string | null
  correctAnswer: string
  context: string | null
}

function escapeCsvCell(value: string | number | null | undefined): string {
  let s = String(value ?? '')
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`
  }
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

async function generateResultCardBlob({
  title,
  rank,
  totalPlayers,
  name,
  score,
  correctCount,
  totalQuestions,
  bestStreak,
}: {
  title: string
  rank: number
  totalPlayers: number
  name: string
  score: number
  correctCount: number
  totalQuestions: number
  bestStreak: number
}): Promise<Blob | null> {
  if (typeof document === 'undefined') return null
  const W = 1200
  const H = 675
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + r)
    ctx.lineTo(x + w, y + h - r)
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    ctx.lineTo(x + r, y + h)
    ctx.quadraticCurveTo(x, y + h, x, y + h - r)
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.closePath()
  }

  // Deep cobalt gradient backdrop
  const grad = ctx.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, '#0B2A6F')
  grad.addColorStop(0.55, '#196CFF')
  grad.addColorStop(1, '#0F9D7A')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // Soft decorative flat circles
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.beginPath()
  ctx.arc(1060, 110, 180, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(140, 610, 160, 0, Math.PI * 2)
  ctx.fill()

  // Multi-color top strip
  const bars = ['#196CFF', '#FF5A5F', '#0F9D7A', '#F5A623']
  bars.forEach((col, i) => {
    ctx.fillStyle = col
    ctx.fillRect((W / 4) * i, 0, W / 4, 14)
  })

  // Main alabaster card
  ctx.fillStyle = '#FAF9F6'
  rr(56, 56, W - 112, H - 112, 36)
  ctx.fill()

  // Wordmark
  ctx.font = '800 42px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
  ctx.fillStyle = '#101828'
  ctx.fillText('aayah', 106, 134)
  const wA = ctx.measureText('aayah').width
  ctx.fillStyle = '#196CFF'
  ctx.fillText('play', 106 + wA, 134)

  // Quiz title chip
  ctx.font = '700 20px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
  const cleanTitle = title.length > 38 ? `${title.slice(0, 35)}…` : title
  const tw = ctx.measureText(cleanTitle).width + 44
  ctx.fillStyle = '#EEF4FF'
  rr(W - 106 - tw, 98, tw, 46, 23)
  ctx.fill()
  ctx.fillStyle = '#196CFF'
  ctx.fillText(cleanTitle, W - 106 - tw + 22, 128)

  // Rank badge
  const rankColor = rank === 1 ? '#F5A623' : rank === 2 ? '#196CFF' : rank === 3 ? '#FF5A5F' : '#0F9D7A'
  ctx.fillStyle = rankColor
  rr(106, 184, 168, 168, 34)
  ctx.fill()
  ctx.fillStyle = rank === 1 ? '#101828' : '#FFFFFF'
  ctx.font = '800 72px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
  const rText = `#${rank}`
  const rW = ctx.measureText(rText).width
  ctx.fillText(rText, 106 + (168 - rW) / 2, 286)
  ctx.font = '700 18px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
  const ofTxt = `OF ${totalPlayers}`
  const ofW = ctx.measureText(ofTxt).width
  ctx.fillText(ofTxt, 106 + (168 - ofW) / 2, 326)

  // Player name & score
  ctx.fillStyle = '#667085'
  ctx.font = '700 20px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
  ctx.fillText(rank === 1 ? 'CHAMPION RESULT CARD' : 'SESSION RESULT CARD', 308, 222)
  ctx.fillStyle = '#101828'
  ctx.font = '800 58px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
  const cleanName = name.length > 20 ? `${name.slice(0, 18)}…` : name
  ctx.fillText(cleanName, 308, 288)
  ctx.fillStyle = '#196CFF'
  ctx.font = '800 40px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
  ctx.fillText(`${score.toLocaleString()} pts`, 308, 342)

  // 3 stat boxes
  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0
  const stats = [
    { label: 'SCORE', val: score.toLocaleString(), bg: '#EEF4FF', fg: '#196CFF' },
    { label: 'ACCURACY', val: `${correctCount}/${totalQuestions} (${accuracy}%)`, bg: '#D1FAE5', fg: '#047857' },
    { label: 'BEST STREAK', val: `${bestStreak}x`, bg: '#FEF3C7', fg: '#92400E' },
  ]
  const boxW = (W - 212 - 32) / 3
  stats.forEach((st, i) => {
    const bx = 106 + i * (boxW + 16)
    ctx.fillStyle = st.bg
    rr(bx, 396, boxW, 112, 22)
    ctx.fill()
    ctx.fillStyle = st.fg
    ctx.font = '700 16px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
    ctx.fillText(st.label, bx + 24, 432)
    ctx.fillStyle = '#101828'
    ctx.font = '800 32px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
    ctx.fillText(st.val, bx + 24, 478)
  })

  // Footer strip inside card
  ctx.fillStyle = '#475467'
  ctx.font = '600 20px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
  ctx.fillText('Live Quran, Hadith, Sahabah & General Quizzes · No App Required', 106, 572)
  ctx.fillStyle = '#101828'
  ctx.font = '700 19px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
  const cr = 'Built by Ibn Salman'
  const crW = ctx.measureText(cr).width
  ctx.fillText(cr, W - 106 - crW, 572)

  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), 'image/png')
  })
}

export function MentimeterWinners({
  code,
  title,
  totalQuestions,
  board,
  teamMode,
  teamBoard,
  roomStats,
  missedQuestions,
  myId,
  isHost,
  fullscreen,
  theme,
  busy,
  onPlayAgain,
  onHostNew,
}: {
  code: string
  title: string
  totalQuestions: number
  board: LeaderboardEntry[]
  teamMode: boolean
  teamBoard?: TeamLeaderboardEntry[]
  roomStats?: RoomStats | null
  missedQuestions?: MissedQuestionItem[]
  myId?: string
  isHost: boolean
  fullscreen: boolean
  theme: PresenterTheme
  busy: boolean
  onPlayAgain: () => void
  onHostNew: () => void
}) {
  const [beat, setBeat] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState<'rankings' | 'summary' | 'recap'>('rankings')
  const [scoreShared, setScoreShared] = useState(false)
  const [cardBusy, setCardBusy] = useState(false)
  const [cardStatus, setCardStatus] = useState('')

  useEffect(() => {
    setBeat(0)
    const t1 = setTimeout(() => setBeat(1), 260)
    const t2 = setTimeout(() => setBeat(2), 780)
    const t3 = setTimeout(() => setBeat(3), 1350)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
    }
  }, [code])

  const isCustomTheme = theme.id !== 'alabaster'
  const cardStyle = isCustomTheme
    ? { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }
    : undefined
  const surfaceStyle = isCustomTheme
    ? { backgroundColor: theme.surface, color: theme.text }
    : undefined
  const myRank = myId ? board.findIndex(p => p.id === myId) + 1 : 0
  const myEntry = myId ? board.find(p => p.id === myId) : undefined
  const winner = board[0]
  const second = board[1]
  const third = board[2]

  const shareResultCard = async (downloadOnly = false) => {
    const target = myEntry ?? winner
    const targetRank = myEntry ? myRank : 1
    if (!target || cardBusy) return
    setCardBusy(true)
    setCardStatus('')
    try {
      const blob = await generateResultCardBlob({
        title,
        rank: targetRank,
        totalPlayers: Math.max(1, board.length),
        name: target.name,
        score: target.score,
        correctCount: target.correctCount ?? 0,
        totalQuestions,
        bestStreak: target.bestStreak ?? target.streak ?? 0,
      })
      if (!blob) return
      const filename = `aayahplay-${code}-rank-${targetRank}.png`
      const file = new File([blob], filename, { type: 'image/png' })
      if (
        !downloadOnly &&
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `My aayahplay Result Card`,
          text: `I finished #${targetRank} with ${target.score.toLocaleString()} pts on aayahplay!`,
          files: [file],
        })
        setCardStatus('Shared!')
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = filename
        document.body.appendChild(a)
        a.click()
        a.remove()
        URL.revokeObjectURL(url)
        setCardStatus('Card Saved!')
      }
      setTimeout(() => setCardStatus(''), 2500)
    } catch {
      setCardStatus('Try Download')
      setTimeout(() => setCardStatus(''), 2200)
    } finally {
      setCardBusy(false)
    }
  }

  const shareMyScore = async () => {
    if (!myEntry) return
    const accuracyPart =
      myEntry.correctCount != null
        ? ` (${myEntry.correctCount}/${totalQuestions} correct)`
        : ''
    const url = typeof window !== 'undefined' ? window.location.origin : ''
    const text = `I finished #${myRank} on aayahplay with ${myEntry.score.toLocaleString()} pts${accuracyPart}! Play live Quran & Knowledge quizzes: ${url}`
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title: 'My aayahplay Score', text, url })
      } else {
        await navigator.clipboard.writeText(text)
      }
      setScoreShared(true)
      setTimeout(() => setScoreShared(false), 2200)
    } catch {
      try {
        await navigator.clipboard.writeText(text)
        setScoreShared(true)
        setTimeout(() => setScoreShared(false), 2200)
      } catch {
        // Ignore clipboard errors
      }
    }
  }

  const exportCsv = () => {
    const header = [
      'Rank',
      'Player',
      'Team',
      'Score',
      'Correct',
      'TotalQuestions',
      'AccuracyPct',
      'AvgTimeSec',
      'BestStreak',
    ]
    const rows = board.map((p, idx) => {
      const correct = p.correctCount ?? 0
      const pct = totalQuestions > 0 ? Math.round((correct / totalQuestions) * 100) : 0
      return [
        idx + 1,
        p.name,
        p.team ?? 'solo',
        p.score,
        correct,
        totalQuestions,
        `${pct}%`,
        p.avgTimeSec != null ? p.avgTimeSec.toFixed(1) : '',
        p.bestStreak ?? p.streak ?? 0,
      ]
        .map(escapeCsvCell)
        .join(',')
    })
    const csv = [header.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `aayahplay-${code}-results.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className={fullscreen ? 'flex h-full min-h-0 flex-col gap-3' : 'space-y-6'}>
      {/* Mentimeter Dramatic 3-Beat Winner Reveal */}
      <section
        className={`relative flex flex-col items-center justify-center overflow-hidden rounded-2xl bg-[#101828] px-4 text-center sm:px-10 ${
          fullscreen ? 'min-h-0 flex-1 py-5 sm:py-6' : 'pt-10 pb-10 sm:pt-12 sm:pb-12'
        }`}
      >
        {beat >= 3 && <ConfettiBurst />}

        <div className="relative z-10 flex w-full max-w-3xl flex-col items-center">
          <span className="rounded-full bg-white/12 px-4 py-1 text-[11px] font-bold tracking-wider text-white uppercase">
            Final Results · {totalQuestions} Questions
          </span>

          <h1
            className={`mt-2.5 font-extrabold tracking-[-0.04em] text-white transition-all duration-500 ${
              fullscreen ? 'text-2xl sm:text-4xl' : 'text-3xl sm:text-5xl'
            }`}
          >
            {beat >= 3 && winner
              ? `The winner is ${winner.name}!`
              : beat >= 2
                ? 'And the winner is…'
                : 'Final Standings'}
          </h1>

          {myEntry && (
            <p className="mt-2 rounded-full bg-white/12 px-4 py-1 text-xs font-semibold text-[#DBEAFE] sm:text-sm">
              You finished #{myRank} · {myEntry.score.toLocaleString()} pts
              {myEntry.correctCount != null
                ? ` · ${myEntry.correctCount}/${totalQuestions} correct`
                : ''}
            </p>
          )}

          {/* Staggered 3-Place Podium */}
          {board.length > 0 && (
            <div
              className={`grid w-full max-w-2xl grid-cols-3 items-end gap-2 sm:gap-4 ${
                fullscreen ? 'mt-5' : 'mt-8'
              }`}
            >
              {/* 2nd Place */}
              <div
                className={`min-w-0 transition-all duration-500 ease-out ${
                  beat >= 2 ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
                }`}
              >
                {second ? (
                  <div
                    className={`rounded-t-2xl bg-[#196CFF] px-2 text-white sm:px-4 ${
                      fullscreen ? 'pt-3 pb-4' : 'pt-4 pb-6 sm:pb-8'
                    }`}
                  >
                    <PlayerAvatar
                      avatarId={second.avatar}
                      size="md"
                      className="mx-auto ring-2 ring-white"
                    />
                    <p className="mt-1.5 text-xs font-extrabold sm:text-sm">2nd</p>
                    <p className="mt-0.5 truncate text-xs font-bold sm:text-base">
                      {second.name}
                    </p>
                    <p className="text-[11px] font-semibold text-[#DBEAFE] tabular-nums sm:text-sm">
                      {second.score.toLocaleString()} pts
                    </p>
                  </div>
                ) : (
                  <div />
                )}
              </div>

              {/* 1st Place Winner */}
              <div
                className={`min-w-0 transition-all duration-500 ease-out ${
                  beat >= 3
                    ? 'scale-100 translate-y-0 opacity-100'
                    : 'scale-95 translate-y-10 opacity-0'
                }`}
              >
                {winner && (
                  <div
                    className={`relative rounded-t-2xl bg-[#F5A623] px-2 text-[#101828] sm:px-4 ${
                      fullscreen ? 'pt-4 pb-7' : 'pt-6 pb-9 sm:pb-12'
                    }`}
                  >
                    <span className="animate-crown absolute -top-5 left-1/2 -translate-x-1/2 text-[#F5A623]">
                      <FlatCrownIcon className="h-7 w-7" />
                    </span>
                    <PlayerAvatar
                      avatarId={winner.avatar}
                      size={fullscreen ? 'md' : 'lg'}
                      className="mx-auto ring-2 ring-white"
                    />
                    <p className="mt-1.5 text-xs font-extrabold uppercase sm:text-sm">
                      Winner
                    </p>
                    <p className="mt-0.5 truncate text-sm font-extrabold sm:text-lg">
                      {winner.name}
                    </p>
                    <p className="text-xs font-bold tabular-nums sm:text-base">
                      {winner.score.toLocaleString()} pts
                    </p>
                    {(winner.bestStreak ?? 0) >= 2 && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#101828] px-2 py-0.5 text-[10px] font-bold text-[#F5A623]">
                        <FlatFastIcon className="h-2.5 w-2.5" />
                        {winner.bestStreak} streak
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* 3rd Place */}
              <div
                className={`min-w-0 transition-all duration-500 ease-out ${
                  beat >= 1 ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
                }`}
              >
                {third ? (
                  <div
                    className={`rounded-t-2xl bg-[#FF5A5F] px-2 text-white sm:px-4 ${
                      fullscreen ? 'pt-2.5 pb-3' : 'pt-3 pb-4 sm:pb-6'
                    }`}
                  >
                    <PlayerAvatar
                      avatarId={third.avatar}
                      size="md"
                      className="mx-auto ring-2 ring-white"
                    />
                    <p className="mt-1.5 text-xs font-extrabold sm:text-sm">3rd</p>
                    <p className="mt-0.5 truncate text-xs font-bold sm:text-base">
                      {third.name}
                    </p>
                    <p className="text-[11px] font-semibold text-[#FFE4DE] tabular-nums sm:text-sm">
                      {third.score.toLocaleString()} pts
                    </p>
                  </div>
                ) : (
                  <div />
                )}
              </div>
            </div>
          )}

          {/* Compact Winner Action Strip */}
          <div className={`flex flex-wrap justify-center gap-2 ${fullscreen ? 'mt-4' : 'mt-7'}`}>
            {isHost && (
              <button
                type="button"
                onClick={onPlayAgain}
                disabled={busy}
                className="btn-slide rounded-xl bg-[#0F9D7A] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#0D8A6B] disabled:opacity-60 sm:text-sm"
              >
                {busy ? 'Resetting…' : 'Play Again (Same Room)'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setModalTab(isHost ? 'summary' : 'recap')
                setModalOpen(true)
              }}
              className="btn-slide rounded-xl bg-white px-5 py-2.5 text-xs font-extrabold text-[#101828] hover:bg-[#EEF4FF] sm:text-sm"
            >
              {isHost ? 'Results & CSV Export' : 'My Recap & Missed Verses'}
            </button>
            {(myEntry || winner) && (
              <>
                <button
                  type="button"
                  disabled={cardBusy}
                  onClick={() => void shareResultCard(false)}
                  className="btn-slide rounded-xl bg-[#F5A623] px-5 py-2.5 text-xs font-extrabold text-[#101828] hover:bg-[#E09612] disabled:opacity-60 sm:text-sm"
                >
                  {cardStatus || (cardBusy ? 'Creating…' : 'Share Result Card')}
                </button>
                <button
                  type="button"
                  disabled={cardBusy}
                  onClick={() => void shareResultCard(true)}
                  className="btn-slide rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-60 sm:text-sm"
                >
                  Download Card
                </button>
              </>
            )}
            {!isHost && myEntry && (
              <button
                type="button"
                onClick={shareMyScore}
                className="btn-slide rounded-xl bg-[#0F9D7A] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#0D8A6B] sm:text-sm"
              >
                {scoreShared ? 'Score Copied!' : 'Copy Score'}
              </button>
            )}
            {isHost && (
              <button
                type="button"
                onClick={onHostNew}
                disabled={busy}
                className="btn-slide rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-60 sm:text-sm"
              >
                New Room
              </button>
            )}
            <Link
              href="/"
              className="btn-slide rounded-xl border border-white/25 bg-transparent px-4 py-2.5 text-xs font-bold text-white/90 hover:bg-white/10 sm:text-sm"
            >
              Home
            </Link>
          </div>
        </div>
      </section>

      {/* Non-fullscreen inline Team Standings & Rankings */}
      {!fullscreen && teamMode && teamBoard && teamBoard.length > 0 && (
        <section
          className="rounded-2xl border border-[#E4E7EC] bg-white p-5 text-[#101828] sm:p-6"
          style={cardStyle}
        >
          <h2 className="mb-3 text-lg font-extrabold">
            Team Standings
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {teamBoard.map((tb, idx) => (
              <div
                key={tb.id}
                className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4 text-center"
                style={{
                  ...(isCustomTheme
                    ? { backgroundColor: theme.surface, borderColor: theme.border }
                    : {}),
                  borderTopWidth: '4px',
                  borderTopColor: tb.color,
                }}
              >
                <p
                  className="text-[11px] font-bold tracking-wider uppercase"
                  style={{ color: theme.isDark ? '#F8FAFC' : tb.text }}
                >
                  #{idx + 1} · {tb.label}
                </p>
                <p className="mt-1 text-xl font-extrabold tabular-nums">
                  {tb.score.toLocaleString()} pts
                </p>
                <p className="text-[11px] font-medium text-[#667085]">
                  {tb.members} {tb.members === 1 ? 'player' : 'players'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {!fullscreen && (
        <section
          className="rounded-2xl border border-[#E4E7EC] bg-white p-5 text-[#101828] sm:p-8"
          style={cardStyle}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold sm:text-xl">
              Full Rankings
            </h2>
            <div className="flex items-center gap-2">
              {isHost && (
                <button
                  type="button"
                  onClick={exportCsv}
                  className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-bold text-[#101828] hover:border-[#196CFF] hover:text-[#196CFF]"
                >
                  Export CSV
                </button>
              )}
              <span
                className="rounded-full bg-[#FAF9F6] px-3 py-1 text-xs font-bold text-[#475467] tabular-nums"
                style={isCustomTheme ? { backgroundColor: theme.surface, color: theme.muted } : undefined}
              >
                {board.length} players
              </span>
            </div>
          </div>
          <ol className="space-y-2">
            {board.slice(0, 50).map((p, i) => {
              const isMe = p.id === myId
              return (
                <li
                  key={p.id}
                  className={`flex items-center justify-between rounded-xl px-4 py-3 ${
                    isMe ? 'border border-[#196CFF] bg-[#EEF4FF] text-[#101828]' : 'bg-[#FAF9F6] text-[#101828]'
                  }`}
                  style={isMe ? undefined : surfaceStyle}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-extrabold text-[#101828] tabular-nums">
                      {i + 1}
                    </span>
                    <PlayerAvatar avatarId={p.avatar} size="sm" />
                    <span className="truncate text-sm font-bold">
                      {p.name}
                      {isMe && (
                        <span className="ml-2 rounded-full bg-[#196CFF] px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                          You
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums sm:text-sm">
                    {p.correctCount != null && (
                      <span className="hidden opacity-75 sm:inline">
                        {p.correctCount}/{totalQuestions}
                      </span>
                    )}
                    <span className="font-extrabold text-[#196CFF]">
                      {p.score.toLocaleString()} pts
                    </span>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      {/* Results, Room Summary, CSV Export & Player Missed Verses Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/65 p-4 backdrop-blur-[2px]"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white text-[#101828] shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E4E7EC] bg-[#FAF9F6] px-5 py-3.5">
              <div className="min-w-0">
                <h2 className="truncate text-base font-extrabold">{title}</h2>
                <p className="text-[11px] font-medium text-[#667085]">
                  Room {code} · {board.length} players · {totalQuestions} questions
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1 text-xs font-bold text-[#475467] hover:border-[#101828]"
              >
                Close ×
              </button>
            </div>

            <div className="flex border-b border-[#E4E7EC] bg-white px-5">
              {(
                [
                  { id: 'rankings', label: 'Rankings' },
                  { id: 'summary', label: 'Summary & CSV' },
                  { id: 'recap', label: 'My Recap' },
                ] as const
              ).map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setModalTab(t.id)}
                  className={`border-b-2 px-4 py-2.5 text-xs font-extrabold transition-colors ${
                    modalTab === t.id
                      ? 'border-[#196CFF] text-[#196CFF]'
                      : 'border-transparent text-[#667085] hover:text-[#101828]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {modalTab === 'rankings' && (
                <ol className="space-y-2">
                  {board.map((p, i) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] px-4 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="w-6 text-xs font-extrabold text-[#475467] tabular-nums">
                          #{i + 1}
                        </span>
                        <PlayerAvatar avatarId={p.avatar} size="xs" />
                        <span className="truncate text-sm font-bold">{p.name}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
                        {p.correctCount != null && (
                          <span className="text-[#475467]">
                            {p.correctCount}/{totalQuestions}
                          </span>
                        )}
                        <span className="font-extrabold text-[#196CFF]">
                          {p.score.toLocaleString()} pts
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              )}

              {modalTab === 'summary' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4">
                      <p className="text-[10px] font-bold tracking-wider text-[#667085] uppercase">
                        Room Accuracy
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-[#0F9D7A] tabular-nums">
                        {roomStats ? `${roomStats.overallAccuracy}%` : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4">
                      <p className="text-[10px] font-bold tracking-wider text-[#667085] uppercase">
                        Total Answers
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-[#101828] tabular-nums">
                        {roomStats?.totalResponses ?? 0}
                      </p>
                    </div>
                    <div className="col-span-2 rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4 sm:col-span-1">
                      <p className="text-[10px] font-bold tracking-wider text-[#667085] uppercase">
                        Top Score
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-[#196CFF] tabular-nums">
                        {winner ? winner.score.toLocaleString() : '0'}
                      </p>
                    </div>
                  </div>

                  {roomStats?.toughestQuestionPrompt && (
                    <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
                      <p className="text-[10px] font-bold tracking-wider text-[#92400E] uppercase">
                        Toughest Question (Q{(roomStats.toughestQuestionIndex ?? 0) + 1} ·{' '}
                        {roomStats.toughestQuestionPct}% correct)
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#101828]">
                        {roomStats.toughestQuestionPrompt}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={exportCsv}
                    className="btn-slide flex w-full items-center justify-center gap-2 rounded-xl bg-[#101828] px-5 py-3 text-sm font-bold text-white hover:bg-[#1D2939]"
                  >
                    Download Full Results CSV
                  </button>
                </div>
              )}

              {modalTab === 'recap' && (
                <div className="space-y-4">
                  {myEntry ? (
                    <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                      <div className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-2.5 text-center sm:p-3.5">
                        <p className="text-[10px] font-bold text-[#667085] uppercase">Accuracy</p>
                        <p className="mt-1 text-lg font-extrabold text-[#0F9D7A] tabular-nums sm:text-xl">
                          {myEntry.correctCount ?? 0}/{totalQuestions}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-2.5 text-center sm:p-3.5">
                        <p className="text-[10px] font-bold text-[#667085] uppercase">Avg Speed</p>
                        <p className="mt-1 text-lg font-extrabold text-[#196CFF] tabular-nums sm:text-xl">
                          {myEntry.avgTimeSec != null ? `${myEntry.avgTimeSec.toFixed(1)}s` : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-2.5 text-center sm:p-3.5">
                        <p className="text-[10px] font-bold text-[#667085] uppercase">Best Streak</p>
                        <p className="mt-1 text-lg font-extrabold text-[#F5A623] tabular-nums sm:text-xl">
                          {myEntry.bestStreak ?? 0}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4 text-center text-xs font-medium text-[#667085]">
                      Host view — player personal recaps appear on each player&apos;s device.
                    </p>
                  )}

                  {missedQuestions && missedQuestions.length > 0 ? (
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold tracking-wider text-[#475467] uppercase">
                        Review Missed Questions ({missedQuestions.length})
                      </p>
                      {missedQuestions.map(mq => (
                        <div
                          key={mq.q}
                          className="rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4"
                        >
                          <p className="text-[10px] font-bold text-[#196CFF] uppercase">
                            Q{mq.q + 1} · {mq.prompt}
                          </p>
                          {mq.arabic && (
                            <p dir="rtl" className="font-arabic mt-1.5 text-xl text-[#101828]">
                              {mq.arabic}
                            </p>
                          )}
                          {mq.translation && (
                            <p className="mt-1 text-xs font-medium text-[#475467]">
                              {mq.translation}
                            </p>
                          )}
                          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[11px] font-bold text-[#065F46]">
                            <FlatCheckIcon className="h-3 w-3" />
                            Answer: {mq.correctAnswer}
                          </p>
                          {mq.context && (
                            <p className="mt-1.5 text-[11px] text-[#667085]">{mq.context}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    myEntry && (
                      <div className="rounded-xl border border-[#A7F3D0] bg-[#D1FAE5]/50 p-4 text-center text-xs font-bold text-[#065F46]">
                        Amazing round — no missed questions to review!
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
