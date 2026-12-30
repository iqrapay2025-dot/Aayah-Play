'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArabicAwareText } from '@/components/ArabicAwareText'
import { PlayerAvatar, getAvatarSvgMarkup } from '@/components/Avatars'
import { ConfettiBurst } from '@/components/ConfettiBurst'
import { FlatCheckIcon, FlatCrownIcon, FlatFastIcon } from '@/components/FlatIcons'
import {
  LeaderboardEntry,
  TeamLeaderboardEntry,
} from '@/components/MentimeterLeaderboard'
import { trackEvent } from '@/lib/analytics/client'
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

function loadImageUrl(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function loadSvgImage(markup: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = encoded
  })
}

async function generateResultCardBlob({
  title,
  rank,
  totalPlayers,
  name,
  avatarId,
  score,
  correctCount,
  totalQuestions,
  bestStreak,
  isDark = false,
}: {
  title: string
  rank: number
  totalPlayers: number
  name: string
  avatarId?: string
  score: number
  correctCount: number
  totalQuestions: number
  bestStreak: number
  isDark?: boolean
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

  const rTop = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + r)
    ctx.lineTo(x + w, y + h)
    ctx.lineTo(x, y + h)
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.closePath()
  }

  // Scandinavian Mentimeter palette
  const matteBg = isDark ? '#0B1220' : '#F7F7F5'
  const cardBg = isDark ? '#11162B' : '#FFFFFF'
  const borderCol = isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB'
  const ink = isDark ? '#F8FAFC' : '#101828'
  const muted = isDark ? '#CBD5E1' : '#5B6472'
  const subtle = isDark ? '#8B97B8' : '#8C94A2'
  const pillBg = isDark ? 'rgba(255,255,255,0.08)' : '#F4F1EA'
  const statBg = isDark ? '#181F3A' : '#FAF9F6'
  const fontStack = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'

  // Architectural podium pillar colors
  const pillarFill =
    rank === 1
      ? isDark
        ? '#4F6DF5'
        : '#101828'
      : rank === 2
        ? isDark
          ? '#242E52'
          : '#E8EAF0'
        : rank === 3
          ? isDark
            ? '#1C2544'
            : '#F2EFE9'
          : '#3B66F5'
  const pillarInk =
    rank === 1 || rank > 3 ? '#FFFFFF' : isDark ? '#F8FAFC' : '#101828'
  const pillarSub =
    rank === 1 || rank > 3
      ? 'rgba(255,255,255,0.75)'
      : isDark
        ? 'rgba(248,250,252,0.7)'
        : '#5B6472'

  // Outer matte
  ctx.fillStyle = matteBg
  ctx.fillRect(0, 0, W, H)

  // Main card with subtle hairline border
  const cardX = 44
  const cardY = 44
  const cardW = W - 88
  const cardH = H - 88
  ctx.save()
  rr(cardX, cardY, cardW, cardH, 32)
  ctx.fillStyle = cardBg
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = borderCol
  ctx.stroke()
  ctx.clip()

  // Top bar: calligraphy logo + non-bold lowercase aayahplay wordmark + quiz title pill
  const logoSrc = isDark ? '/brand/logo-dark.png' : '/brand/logo-light.png'
  const logoImg = await loadImageUrl(logoSrc)
  let wordmarkX = 100
  if (logoImg) {
    const logoH = 54
    const logoW = Math.max(1, Math.round((logoImg.width / Math.max(1, logoImg.height)) * logoH))
    ctx.drawImage(logoImg, 100, 82, logoW, logoH)
    wordmarkX = 100 + logoW + 14
  }
  ctx.font = `400 34px ${fontStack}`
  ctx.fillStyle = ink
  ctx.fillText('aayah', wordmarkX, 121)
  const wA = ctx.measureText('aayah').width
  ctx.fillStyle = isDark ? '#5D8BFF' : '#196CFF'
  ctx.fillText('play', wordmarkX + wA, 121)

  ctx.font = `700 18px ${fontStack}`
  const cleanTitle = title.length > 36 ? `${title.slice(0, 33)}…` : title
  const tw = ctx.measureText(cleanTitle).width + 40
  ctx.fillStyle = pillBg
  rr(W - 100 - tw, 88, tw, 42, 21)
  ctx.fill()
  ctx.fillStyle = muted
  ctx.fillText(cleanTitle, W - 100 - tw + 20, 116)

  // Left Architectural Podium Column + Player Character Avatar
  const colX = 100
  const colW = 248
  const colCenterX = colX + colW / 2
  const avatarR = 74
  const avatarCY = 278

  // Flat geometric crown above #1 winner
  if (rank === 1) {
    ctx.fillStyle = '#F4A62A'
    ctx.beginPath()
    ctx.moveTo(colCenterX - 28, avatarCY - avatarR - 14)
    ctx.lineTo(colCenterX - 34, avatarCY - avatarR - 46)
    ctx.lineTo(colCenterX - 14, avatarCY - avatarR - 28)
    ctx.lineTo(colCenterX, avatarCY - avatarR - 54)
    ctx.lineTo(colCenterX + 14, avatarCY - avatarR - 28)
    ctx.lineTo(colCenterX + 34, avatarCY - avatarR - 46)
    ctx.lineTo(colCenterX + 28, avatarCY - avatarR - 14)
    ctx.closePath()
    ctx.fill()
  }

  // Draw circular character avatar
  const avatarImg = await loadSvgImage(getAvatarSvgMarkup(avatarId))
  ctx.save()
  ctx.beginPath()
  ctx.arc(colCenterX, avatarCY, avatarR, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip()
  if (avatarImg) {
    ctx.drawImage(
      avatarImg,
      colCenterX - avatarR,
      avatarCY - avatarR,
      avatarR * 2,
      avatarR * 2
    )
  } else {
    ctx.fillStyle = '#3B66F5'
    ctx.fillRect(colCenterX - avatarR, avatarCY - avatarR, avatarR * 2, avatarR * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.font = `800 58px ${fontStack}`
    const init = (name.trim()[0] || '?').toUpperCase()
    const initW = ctx.measureText(init).width
    ctx.fillText(init, colCenterX - initW / 2, avatarCY + 20)
  }
  ctx.restore()

  // Avatar ring (gold for #1, crisp hairline otherwise)
  ctx.beginPath()
  ctx.arc(colCenterX, avatarCY, avatarR + (rank === 1 ? 5 : 2), 0, Math.PI * 2)
  ctx.lineWidth = rank === 1 ? 8 : 3
  ctx.strokeStyle = rank === 1 ? '#F4A62A' : borderCol
  ctx.stroke()

  // Architectural podium pillar rising cleanly to bottom edge of card
  const pillarY = rank === 1 ? 378 : 396
  const pillarH = cardY + cardH - pillarY + 2
  ctx.fillStyle = pillarFill
  rTop(colX, pillarY, colW, pillarH, 24)
  ctx.fill()

  ctx.fillStyle = pillarInk
  ctx.font = `800 84px ${fontStack}`
  const rankStr = `#${rank}`
  const rankW = ctx.measureText(rankStr).width
  ctx.fillText(rankStr, colCenterX - rankW / 2, pillarY + 114)

  ctx.fillStyle = pillarSub
  ctx.font = `700 18px ${fontStack}`
  const ofStr = `OF ${totalPlayers} ${totalPlayers === 1 ? 'PLAYER' : 'PLAYERS'}`
  const ofW = ctx.measureText(ofStr).width
  ctx.fillText(ofStr, colCenterX - ofW / 2, pillarY + 154)

  // Right Editorial Column
  const rx = 408
  const rightW = cardX + cardW - 56 - rx

  const eyebrow =
    rank === 1
      ? 'CHAMPION RESULT CARD'
      : rank <= 3
        ? 'PODIUM FINISH'
        : 'SESSION RESULT CARD'
  ctx.fillStyle = rank === 1 ? '#D97706' : '#3B66F5'
  ctx.font = `800 16px ${fontStack}`
  ctx.fillText(eyebrow, rx, 232)

  ctx.fillStyle = ink
  ctx.font = `800 62px ${fontStack}`
  const cleanName = name.length > 18 ? `${name.slice(0, 16)}…` : name
  ctx.fillText(cleanName, rx, 302)

  ctx.fillStyle = '#3B66F5'
  ctx.font = `800 42px ${fontStack}`
  ctx.fillText(`${score.toLocaleString()} pts`, rx, 358)

  // 3 clean flat stat cards
  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0
  const stats = [
    { label: 'SCORE', val: score.toLocaleString(), accent: '#3B66F5' },
    { label: 'ACCURACY', val: `${accuracy}%`, accent: '#00A88F' },
    { label: 'BEST STREAK', val: `${bestStreak}x`, accent: '#D97706' },
  ]
  const gap = 16
  const boxW = (rightW - gap * 2) / 3
  stats.forEach((st, i) => {
    const bx = rx + i * (boxW + gap)
    const by = 404
    ctx.fillStyle = statBg
    rr(bx, by, boxW, 108, 20)
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = borderCol
    ctx.stroke()

    ctx.fillStyle = st.accent
    ctx.font = `800 14px ${fontStack}`
    ctx.fillText(st.label, bx + 22, by + 38)

    ctx.fillStyle = ink
    ctx.font = `800 34px ${fontStack}`
    ctx.fillText(st.val, bx + 22, by + 82)
  })

  // Hairline footer inside right column
  ctx.fillStyle = borderCol
  ctx.fillRect(rx, 548, rightW, 1.5)

  ctx.fillStyle = subtle
  ctx.font = `600 16px ${fontStack}`
  ctx.fillText('aayahplay.vercel.app · Live Quran, Hadith, Sahabah & General Quizzes', rx, 584)

  ctx.fillStyle = ink
  ctx.font = `700 16px ${fontStack}`
  const cr = 'Built by Ibn Salman'
  const crW = ctx.measureText(cr).width
  ctx.fillText(cr, rx + rightW - crW, 584)

  ctx.restore()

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
        avatarId: target.avatar,
        score: target.score,
        correctCount: target.correctCount ?? 0,
        totalQuestions,
        bestStreak: target.bestStreak ?? target.streak ?? 0,
        isDark: theme.isDark,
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
        trackEvent('result_card_shared', {
          code,
          rank: targetRank,
          method: 'share',
        })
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
        trackEvent('result_card_shared', {
          code,
          rank: targetRank,
          method: 'download',
        })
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
    trackEvent('results_csv_exported', { code, player_count: board.length })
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
      {/* Authentic Mentimeter Architectural Rising Podium */}
      <section
        className={`relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border px-4 text-center sm:px-10 ${
          theme.isDark
            ? 'border-white/12 bg-[#11162B] text-[#F8FAFC]'
            : 'border-[#E5E7EB] bg-white text-[#101828]'
        } ${
          fullscreen ? 'min-h-0 flex-1 pt-6 pb-0' : 'pt-10 pb-0 sm:pt-12'
        }`}
      >
        {/* Subtle faded background horizontal leaderboard bars (Stitch FinalWinnerCelebration) */}
        {board.length > 0 && (
          <div
            className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${
              theme.isDark ? 'opacity-[0.12]' : 'opacity-[0.08]'
            }`}
            aria-hidden="true"
          >
            <div className="mx-auto flex h-full max-w-4xl flex-col justify-center gap-5 px-6 sm:px-10">
              {board.slice(0, 6).map((p, idx) => {
                const maxS = Math.max(100, board[0]?.score ?? 100)
                const pct = Math.max(24, Math.round((p.score / maxS) * 86))
                const barColors = ['#3B66F5', '#E85D75', '#00A88F', '#F4A62A']
                return (
                  <div key={`bg-${p.id}`} className="flex items-center gap-4">
                    <div className="w-8 shrink-0 sm:w-12" />
                    <div
                      className="h-7 rounded-full sm:h-8"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: barColors[idx % barColors.length],
                      }}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {beat >= 3 && <ConfettiBurst />}

        <div className="relative z-10 flex w-full max-w-3xl flex-1 flex-col items-center justify-between">
          <div className="flex flex-col items-center">
            <span
              className={`text-[11px] font-bold tracking-[0.16em] uppercase ${
                theme.isDark ? 'text-[#8B97B8]' : 'text-[#667085]'
              }`}
            >
              Final Results · {totalQuestions} Questions
            </span>

            {beat >= 3 && winner && (
              <span
                className={`mt-2.5 inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold tabular-nums ${
                  theme.isDark
                    ? 'border-[#F4A62A]/35 bg-[#F4A62A]/15 text-[#FCD34D]'
                    : 'border-[#F4A62A]/40 bg-[#FEF6E6] text-[#8A5300]'
                }`}
              >
                {winner.correctCount != null
                  ? `1st Place · ${winner.correctCount}/${totalQuestions} Correct`
                  : `1st Place · ${winner.score.toLocaleString()} p`}
              </span>
            )}

            <h1
              className={`mt-2 font-extrabold tracking-[-0.03em] transition-all duration-500 ${
                fullscreen ? 'text-2xl sm:text-4xl' : 'text-3xl sm:text-5xl'
              }`}
            >
              {beat >= 3 && winner ? (
                <>
                  The winner is{' '}
                  <span className="text-[#3B66F5]">{winner.name}</span>
                </>
              ) : beat >= 2 ? (
                'And the winner is…'
              ) : (
                'Final Standings'
              )}
            </h1>

            {myEntry && (
              <p
                className={`mt-2.5 rounded-full px-4 py-1 text-xs font-semibold tabular-nums sm:text-sm ${
                  theme.isDark
                    ? 'bg-white/10 text-[#CBD5E1]'
                    : 'bg-[#F1F2F6] text-[#475467]'
                }`}
              >
                You finished #{myRank} · {myEntry.score.toLocaleString()} pts
                {myEntry.correctCount != null
                  ? ` · ${myEntry.correctCount}/${totalQuestions} correct`
                  : ''}
              </p>
            )}

            {/* Compact Winner Action Strip */}
            <div className={`flex flex-wrap justify-center gap-2 ${fullscreen ? 'mt-3.5' : 'mt-6'}`}>
              {isHost && (
                <button
                  type="button"
                  onClick={onPlayAgain}
                  disabled={busy}
                  className="btn-slide rounded-full bg-[#00A88F] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#008F7A] disabled:opacity-60 sm:text-sm"
                >
                  {busy ? 'Resetting…' : 'Play Again'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setModalTab(isHost ? 'summary' : 'recap')
                  setModalOpen(true)
                }}
                className={`btn-slide rounded-full border px-4 py-2 text-xs font-bold sm:text-sm ${
                  theme.isDark
                    ? 'border-white/20 bg-white/8 text-white hover:bg-white/15'
                    : 'border-[#E5E7EB] bg-[#F7F7F5] text-[#101828] hover:border-[#3B66F5]'
                }`}
              >
                {isHost ? 'Results & CSV' : 'My Recap'}
              </button>
              {(myEntry || winner) && (
                <>
                  <button
                    type="button"
                    disabled={cardBusy}
                    onClick={() => void shareResultCard(false)}
                    className="btn-slide rounded-full bg-[#F4A62A] px-4 py-2 text-xs font-extrabold text-[#101828] hover:bg-[#E09612] disabled:opacity-60 sm:text-sm"
                  >
                    {cardStatus || (cardBusy ? 'Creating…' : 'Share Card')}
                  </button>
                  <button
                    type="button"
                    disabled={cardBusy}
                    onClick={() => void shareResultCard(true)}
                    className={`btn-slide rounded-full border px-4 py-2 text-xs font-bold disabled:opacity-60 sm:text-sm ${
                      theme.isDark
                        ? 'border-white/20 bg-transparent text-white/90 hover:bg-white/10'
                        : 'border-[#E5E7EB] bg-white text-[#475467] hover:border-[#101828]'
                    }`}
                  >
                    Download
                  </button>
                </>
              )}
              {!isHost && myEntry && (
                <button
                  type="button"
                  onClick={shareMyScore}
                  className="btn-slide rounded-full bg-[#3B66F5] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#2E55DC] sm:text-sm"
                >
                  {scoreShared ? 'Copied!' : 'Copy Score'}
                </button>
              )}
              {isHost && (
                <button
                  type="button"
                  onClick={onHostNew}
                  disabled={busy}
                  className={`btn-slide rounded-full border px-4 py-2 text-xs font-bold disabled:opacity-60 sm:text-sm ${
                    theme.isDark
                      ? 'border-white/20 bg-transparent text-white/90 hover:bg-white/10'
                      : 'border-[#E5E7EB] bg-white text-[#475467] hover:border-[#101828]'
                  }`}
                >
                  New Room
                </button>
              )}
              <Link
                href="/"
                className={`btn-slide rounded-full border px-4 py-2 text-xs font-bold sm:text-sm ${
                  theme.isDark
                    ? 'border-white/15 text-white/75 hover:bg-white/10'
                    : 'border-[#E5E7EB] text-[#667085] hover:text-[#101828]'
                }`}
              >
                Home
              </Link>
            </div>
          </div>

          {/* Architectural Rising 3-Step Podium */}
          {board.length > 0 && (
            <div
              className={`mt-auto grid w-full max-w-2xl grid-cols-3 items-end gap-1.5 px-0.5 sm:gap-6 sm:px-1 ${
                fullscreen ? 'pt-6' : 'pt-10'
              }`}
            >
              {/* 2nd Place */}
              <div className="menti-col-rise-2 flex min-w-0 flex-col items-center">
                {second ? (
                  <>
                    <PlayerAvatar
                      avatarId={second.avatar}
                      size={fullscreen ? 'md' : 'lg'}
                      className={theme.isDark ? 'ring-2 ring-[#11162B]' : 'ring-2 ring-white'}
                    />
                    <p className="mt-2 max-w-full truncate text-xs font-bold sm:text-base">
                      {second.name}
                    </p>
                    <p
                      className={`mb-2.5 text-[11px] font-semibold tabular-nums sm:text-xs ${
                        theme.isDark ? 'text-[#CBD5E1]' : 'text-[#5B6472]'
                      }`}
                    >
                      {second.score.toLocaleString()} pts
                    </p>
                    <div
                      className={`flex w-full flex-col items-center justify-start rounded-t-xl pt-3.5 ${
                        theme.isDark
                          ? 'bg-[#242E52] text-[#F8FAFC]'
                          : 'bg-[#E8EAF0] text-[#101828]'
                      } ${fullscreen ? 'h-24 sm:h-32' : 'h-28 sm:h-36'}`}
                    >
                      <span className="text-xl font-extrabold sm:text-4xl">2</span>
                      {second.correctCount != null && totalQuestions > 0 && (
                        <span className="mt-1 text-[11px] font-semibold opacity-70 tabular-nums">
                          {Math.round((second.correctCount / totalQuestions) * 100)}%
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <div />
                )}
              </div>

              {/* 1st Place Winner */}
              <div className="menti-col-rise-1 flex min-w-0 flex-col items-center">
                {winner && (
                  <>
                    <span className="menti-crown-drop mb-1 text-[#F4A62A]" aria-hidden="true">
                      <FlatCrownIcon className="h-7 w-7" />
                    </span>
                    <PlayerAvatar
                      avatarId={winner.avatar}
                      size={fullscreen ? 'lg' : 'xl'}
                      className="shadow-lg ring-4 ring-[#F4A62A]"
                    />
                    <p className="mt-2 max-w-full truncate text-sm font-extrabold sm:text-lg">
                      {winner.name}
                    </p>
                    <p className="mb-2.5 text-xs font-extrabold text-[#D97706] tabular-nums sm:text-sm">
                      {winner.score.toLocaleString()} pts
                    </p>
                    <div
                      className={`flex w-full flex-col items-center justify-start rounded-t-xl pt-4 ${
                        theme.isDark
                          ? 'bg-[#4F6DF5] text-white'
                          : 'bg-[#101828] text-white'
                      } ${fullscreen ? 'h-32 sm:h-44' : 'h-40 sm:h-52'}`}
                    >
                      <span className="text-2xl font-extrabold sm:text-5xl">1</span>
                      {winner.correctCount != null && totalQuestions > 0 && (
                        <span className="mt-1 text-[11px] font-semibold opacity-75 tabular-nums sm:text-xs">
                          {Math.round((winner.correctCount / totalQuestions) * 100)}%
                          <span className="hidden sm:inline"> accuracy</span>
                        </span>
                      )}
                      {(winner.bestStreak ?? 0) >= 2 && (
                        <span className="mt-2 inline-flex items-center gap-0.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-[#FCD34D] sm:gap-1 sm:px-2.5 sm:text-[10px]">
                          <FlatFastIcon className="h-2.5 w-2.5" />
                          {winner.bestStreak} streak
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* 3rd Place */}
              <div className="menti-col-rise-3 flex min-w-0 flex-col items-center">
                {third ? (
                  <>
                    <PlayerAvatar
                      avatarId={third.avatar}
                      size="md"
                      className={theme.isDark ? 'ring-2 ring-[#11162B]' : 'ring-2 ring-white'}
                    />
                    <p className="mt-2 max-w-full truncate text-xs font-bold sm:text-base">
                      {third.name}
                    </p>
                    <p
                      className={`mb-2.5 text-[11px] font-semibold tabular-nums sm:text-xs ${
                        theme.isDark ? 'text-[#CBD5E1]' : 'text-[#5B6472]'
                      }`}
                    >
                      {third.score.toLocaleString()} pts
                    </p>
                    <div
                      className={`flex w-full flex-col items-center justify-start rounded-t-xl pt-3 ${
                        theme.isDark
                          ? 'bg-[#1C2544] text-[#E2E8F0]'
                          : 'bg-[#F2EFE9] text-[#101828]'
                      } ${fullscreen ? 'h-20 sm:h-24' : 'h-20 sm:h-28'}`}
                    >
                      <span className="text-lg font-extrabold sm:text-3xl">3</span>
                      {third.correctCount != null && totalQuestions > 0 && (
                        <span className="mt-1 text-[11px] font-semibold opacity-70 tabular-nums">
                          {Math.round((third.correctCount / totalQuestions) * 100)}%
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <div />
                )}
              </div>
            </div>
          )}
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
            {board.slice(0, 200).map((p, i) => {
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
                            <span>
                              Answer: <ArabicAwareText text={mq.correctAnswer} />
                            </span>
                          </p>
                          {mq.context && (
                            <p className="mt-1.5 text-[11px] leading-relaxed text-[#667085]">
                              <ArabicAwareText text={mq.context} />
                            </p>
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
