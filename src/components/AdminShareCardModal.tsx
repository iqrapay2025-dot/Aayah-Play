'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { AdminDashboardData } from '@/lib/analytics/admin-metrics'
import type { AdminDateRange } from '@/lib/analytics/posthog-query'

export type ShareCardAspect = '16:9' | '1:1'

type AdminShareCardModalProps = {
  open: boolean
  onClose: () => void
  data: AdminDashboardData
  range: AdminDateRange
}

const MENTI_PALETTE = ['#3B66F5', '#00A88F', '#E85D75', '#F4A62A', '#7C5CFA', '#196CFF']

function FlatIcon({ children, className = 'h-4 w-4' }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

function rTop(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h)
  ctx.lineTo(x, y + h)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

function truncateToWidth(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let out = text
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1)
  }
  return `${out.trimEnd()}…`
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const test = current ? `${current} ${word}` : word
    if (ctx.measureText(test).width <= maxWidth) {
      current = test
    } else {
      if (current) lines.push(current)
      current = word
      if (lines.length === maxLines - 1) break
    }
  }

  if (lines.length < maxLines && current) {
    const usedCount = lines.join(' ').split(/\s+/).filter(Boolean).length
    const remaining = words.slice(usedCount).join(' ')
    lines.push(truncateToWidth(ctx, remaining || current, maxWidth))
  }

  lines.slice(0, maxLines).forEach((line, idx) => {
    ctx.fillText(line, x, y + idx * lineHeight)
  })
}

function formatShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function buildDefaultSummary(data: AdminDashboardData): string {
  const t = data.totals
  if (t.uniqueVisitors === 0 && t.roomsCreated === 0 && t.playersJoined === 0) {
    return 'Live traction snapshot tracking visitors, quiz sessions, and player engagement across 14 verified modes.'
  }
  const countryPart =
    data.topCountries.length > 0
      ? ` from ${data.topCountries.length} ${data.topCountries.length === 1 ? 'country' : 'countries'}`
      : ''
  const accuracyPart = t.answersSubmitted > 0 ? ` with ${t.accuracyPct}% answer accuracy` : ''
  return `Engaged ${t.uniqueVisitors.toLocaleString()} unique visitors${countryPart} across ${t.roomsCreated.toLocaleString()} live quiz sessions and ${t.playersJoined.toLocaleString()} players${accuracyPart}.`
}

function drawTopAccentBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const segs = ['#3B66F5', '#00A88F', '#E85D75', '#F4A62A', '#7C5CFA']
  const segW = w / segs.length
  segs.forEach((col, i) => {
    ctx.fillStyle = col
    ctx.fillRect(x + i * segW, y, Math.ceil(segW) + 1, h)
  })
}

function drawMiniBarChartPanel(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number
    y: number
    w: number
    h: number
    data: AdminDashboardData
    panelBg: string
    borderCol: string
    ink: string
    subtle: string
    emptyBar: string
    fontStack: string
  }
) {
  const { x, y, w, h, data, panelBg, borderCol, ink, subtle, emptyBar, fontStack } = opts
  rr(ctx, x, y, w, h, 20)
  ctx.fillStyle = panelBg
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = borderCol
  ctx.stroke()

  const px = 22
  const py = 18
  const innerX = x + px
  const innerW = w - px * 2

  const series = data.daily.slice(-14)
  const totalInChart = series.reduce((acc, d) => acc + d.visitors, 0)
  const maxVal = Math.max(1, ...series.map(d => d.visitors))

  // Panel Header
  ctx.font = `800 12px ${fontStack}`
  ctx.fillStyle = subtle
  ctx.fillText('DAILY VISITORS', innerX, y + py + 10)

  const totalLabel = `${totalInChart.toLocaleString()} in view`
  ctx.font = `800 12px ${fontStack}`
  ctx.fillStyle = '#3B66F5'
  const tlW = ctx.measureText(totalLabel).width
  ctx.fillText(totalLabel, innerX + innerW - tlW, y + py + 10)

  // Hairline baseline chart area
  const chartTop = y + py + 26
  const chartBottom = y + h - 28
  const chartH = Math.max(30, chartBottom - chartTop)

  ctx.fillStyle = borderCol
  ctx.fillRect(innerX, chartBottom, innerW, 2)

  if (series.length === 0) {
    ctx.font = `600 13px ${fontStack}`
    ctx.fillStyle = subtle
    const msg = 'No daily data yet'
    ctx.fillText(msg, innerX + (innerW - ctx.measureText(msg).width) / 2, chartTop + chartH / 2)
    return
  }

  if (series.length === 1) {
    const d = series[0]
    const barW = Math.min(84, innerW * 0.24)
    const barX = innerX + (innerW - barW) / 2
    const barH = d.visitors > 0 ? Math.max(10, Math.round((d.visitors / maxVal) * chartH)) : 4
    ctx.fillStyle = d.visitors > 0 ? '#3B66F5' : emptyBar
    rTop(ctx, barX, chartBottom - barH, barW, barH, 6)
    ctx.fill()

    ctx.font = `700 11px ${fontStack}`
    ctx.fillStyle = subtle
    const lw = ctx.measureText(d.label).width
    ctx.fillText(d.label, innerX + (innerW - lw) / 2, chartBottom + 16)
    return
  }

  const gap = Math.max(4, Math.min(10, Math.floor(innerW / (series.length * 4))))
  const barW = (innerW - gap * (series.length - 1)) / series.length

  series.forEach((d, idx) => {
    const bx = innerX + idx * (barW + gap)
    const bh = d.visitors > 0 ? Math.max(8, Math.round((d.visitors / maxVal) * chartH)) : 4
    ctx.fillStyle = d.visitors > 0 ? '#3B66F5' : emptyBar
    rTop(ctx, bx, chartBottom - bh, barW, bh, 4)
    ctx.fill()
  })

  // First & last date labels below baseline
  ctx.font = `700 11px ${fontStack}`
  ctx.fillStyle = subtle
  ctx.fillText(series[0].label, innerX, chartBottom + 16)
  const lastLabel = series[series.length - 1].label
  const lastW = ctx.measureText(lastLabel).width
  ctx.fillText(lastLabel, innerX + innerW - lastW, chartBottom + 16)

  // Highlight peak marker if positive
  if (totalInChart > 0) {
    ctx.font = `700 11px ${fontStack}`
    ctx.fillStyle = ink
    const peakText = `Peak: ${maxVal.toLocaleString()}`
    const pw = ctx.measureText(peakText).width
    ctx.fillText(peakText, innerX + (innerW - pw) / 2, chartBottom + 16)
  }
}

function drawTopModesPanel(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number
    y: number
    w: number
    h: number
    data: AdminDashboardData
    panelBg: string
    borderCol: string
    ink: string
    muted: string
    subtle: string
    trackBg: string
    fontStack: string
  }
) {
  const { x, y, w, h, data, panelBg, borderCol, ink, muted, subtle, trackBg, fontStack } = opts
  rr(ctx, x, y, w, h, 20)
  ctx.fillStyle = panelBg
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = borderCol
  ctx.stroke()

  const px = 22
  const py = 18
  const innerX = x + px
  const innerW = w - px * 2

  ctx.font = `800 12px ${fontStack}`
  ctx.fillStyle = subtle
  ctx.fillText('TOP QUIZ MODES', innerX, y + py + 10)

  const rightMeta = `${data.totals.decksGenerated.toLocaleString()} decks · 14 modes`
  const rmW = ctx.measureText(rightMeta).width
  ctx.fillStyle = '#00A88F'
  ctx.fillText(rightMeta, innerX + innerW - rmW, y + py + 10)

  const topModes = data.topModes.slice(0, 3)

  if (topModes.length === 0) {
    const highlights = [
      { label: 'Verified built-in question bank', value: '1,050+', color: '#3B66F5' },
      { label: 'Interactive live quiz formats', value: '14 modes', color: '#00A88F' },
      { label: 'Live room player capacity', value: 'Up to 1,000', color: '#E85D75' },
    ]
    const rowStart = y + py + 32
    const rowGap = Math.max(24, (h - py * 2 - 34) / 3)
    highlights.forEach((item, i) => {
      const ry = rowStart + i * rowGap + 10
      ctx.beginPath()
      ctx.arc(innerX + 5, ry - 4, 4.5, 0, Math.PI * 2)
      ctx.fillStyle = item.color
      ctx.fill()
      ctx.font = `700 13px ${fontStack}`
      ctx.fillStyle = ink
      ctx.fillText(item.label, innerX + 18, ry)
      ctx.font = `800 13px ${fontStack}`
      ctx.fillStyle = item.color
      const vw = ctx.measureText(item.value).width
      ctx.fillText(item.value, innerX + innerW - vw, ry)
    })
    return
  }

  const rowStart = y + py + 30
  const rowGap = Math.max(28, (h - py * 2 - 28) / 3)
  topModes.forEach((m, i) => {
    const ry = rowStart + i * rowGap
    const statText = `${m.count.toLocaleString()} · ${m.pct}%`
    ctx.font = `700 12px ${fontStack}`
    const stW = ctx.measureText(statText).width

    ctx.fillStyle = ink
    ctx.font = `700 12.5px ${fontStack}`
    ctx.fillText(truncateToWidth(ctx, m.label, innerW - stW - 16), innerX, ry + 10)

    ctx.fillStyle = muted
    ctx.font = `700 12px ${fontStack}`
    ctx.fillText(statText, innerX + innerW - stW, ry + 10)

    const trackY = ry + 16
    const trackH = 9
    rr(ctx, innerX, trackY, innerW, trackH, trackH / 2)
    ctx.fillStyle = trackBg
    ctx.fill()

    const fillW = Math.max(trackH, Math.round((Math.max(4, Math.min(100, m.pct)) / 100) * innerW))
    rr(ctx, innerX, trackY, fillW, trackH, trackH / 2)
    ctx.fillStyle = MENTI_PALETTE[i % MENTI_PALETTE.length]
    ctx.fill()
  })
}

async function renderAdminAnalysisCard(
  canvas: HTMLCanvasElement,
  opts: {
    data: AdminDashboardData
    isDark: boolean
    aspect: ShareCardAspect
    customNote: string
  }
): Promise<void> {
  const { data, isDark, aspect, customNote } = opts
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready
    } catch {
      // Continue with fallback system font
    }
  }

  const isSquare = aspect === '1:1'
  const W = isSquare ? 1080 : 1200
  const H = isSquare ? 1080 : 675
  canvas.width = W
  canvas.height = H

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Scandinavian Mentimeter Palette
  const matteBg = isDark ? '#0B1220' : '#F7F7F5'
  const cardBg = isDark ? '#11162B' : '#FFFFFF'
  const borderCol = isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB'
  const ink = isDark ? '#F8FAFC' : '#101828'
  const muted = isDark ? '#CBD5E1' : '#5B6472'
  const subtle = isDark ? '#8B97B8' : '#8C94A2'
  const pillBg = isDark ? 'rgba(255,255,255,0.08)' : '#F4F1EA'
  const statBg = isDark ? '#181F3A' : '#FAF9F6'
  const trackBg = isDark ? 'rgba(255,255,255,0.1)' : '#EAECEF'
  const emptyBar = isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB'
  const badgeBg = isDark ? 'rgba(59,102,245,0.22)' : '#EEF4FF'
  const badgeText = isDark ? '#93C5FD' : '#3B66F5'
  const fontStack = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'

  // Outer matte
  ctx.fillStyle = matteBg
  ctx.fillRect(0, 0, W, H)

  // Card frame
  const cardX = 36
  const cardY = 36
  const cardW = W - 72
  const cardH = H - 72
  ctx.save()
  rr(ctx, cardX, cardY, cardW, cardH, isSquare ? 32 : 28)
  ctx.fillStyle = cardBg
  ctx.fill()
  ctx.clip()

  // Crisp Mentimeter top accent bar
  drawTopAccentBar(ctx, cardX, cardY, cardW, isSquare ? 7 : 6)

  const padX = isSquare ? 48 : 52
  const innerX = cardX + padX
  const innerW = cardW - padX * 2

  const t = data.totals
  const today = data.today
  const kpis = [
    {
      label: 'UNIQUE VISITORS',
      value: t.uniqueVisitors.toLocaleString(),
      sub: `+${today.visitors.toLocaleString()} today`,
      color: '#3B66F5',
    },
    {
      label: 'PAGE VIEWS',
      value: t.pageViews.toLocaleString(),
      sub: `+${today.pageViews.toLocaleString()} today`,
      color: '#7C5CFA',
    },
    {
      label: 'SESSIONS HOSTED',
      value: t.roomsCreated.toLocaleString(),
      sub: `${t.gamesCompleted.toLocaleString()} completed`,
      color: '#00A88F',
    },
    {
      label: 'PLAYERS ENGAGED',
      value: t.playersJoined.toLocaleString(),
      sub: `avg ${t.avgPlayersPerSession}/room`,
      color: '#E85D75',
    },
    {
      label: 'QUESTIONS ANSWERED',
      value: t.answersSubmitted.toLocaleString(),
      sub: `${t.accuracyPct}% accuracy`,
      color: '#F4A62A',
    },
    {
      label: 'DECKS GENERATED',
      value: t.decksGenerated.toLocaleString(),
      sub: `${t.chatMessages.toLocaleString()} chats · ${t.reactionsSent.toLocaleString()} reacts`,
      color: '#196CFF',
    },
  ]

  const summaryLine = customNote.trim() || buildDefaultSummary(data)
  const rangeMeta = `${data.rangeLabel} · ${formatShortDate(data.generatedAt)}`

  if (!isSquare) {
    // ==================== 16:9 LANDSCAPE (1200 x 675) ====================
    // Top bar
    ctx.font = `800 32px ${fontStack}`
    ctx.fillStyle = ink
    ctx.fillText('aayah', innerX, 102)
    const aayahW = ctx.measureText('aayah').width
    ctx.fillStyle = '#3B66F5'
    ctx.fillText('play', innerX + aayahW, 102)
    const playW = ctx.measureText('play').width

    const pillX = innerX + aayahW + playW + 18
    ctx.font = `800 11px ${fontStack}`
    const tagText = 'PLATFORM ANALYSIS'
    const tagW = ctx.measureText(tagText).width + 24
    rr(ctx, pillX, 78, tagW, 28, 14)
    ctx.fillStyle = badgeBg
    ctx.fill()
    ctx.fillStyle = badgeText
    ctx.fillText(tagText, pillX + 12, 96)

    // Date range pill right
    ctx.font = `700 13px ${fontStack}`
    const rText = truncateToWidth(ctx, rangeMeta, 340)
    const rW = ctx.measureText(rText).width + 28
    rr(ctx, innerX + innerW - rW, 76, rW, 32, 16)
    ctx.fillStyle = pillBg
    ctx.fill()
    ctx.fillStyle = muted
    ctx.fillText(rText, innerX + innerW - rW + 14, 97)

    // Editorial Headline & Summary
    ctx.font = `800 38px ${fontStack}`
    ctx.fillStyle = ink
    ctx.fillText('aayahplay Platform Summary', innerX, 160)

    ctx.font = `500 16px ${fontStack}`
    ctx.fillStyle = muted
    drawWrappedText(ctx, summaryLine, innerX, 190, innerW, 23, 2)

    // 6 KPI Bento Tiles (3x2)
    const cols = 3
    const gapX = 16
    const gapY = 14
    const tileW = (innerW - gapX * (cols - 1)) / cols
    const tileH = 82
    const gridTop = 242

    kpis.forEach((k, idx) => {
      const col = idx % cols
      const row = Math.floor(idx / cols)
      const tx = innerX + col * (tileW + gapX)
      const ty = gridTop + row * (tileH + gapY)

      rr(ctx, tx, ty, tileW, tileH, 18)
      ctx.fillStyle = statBg
      ctx.fill()
      ctx.lineWidth = 1.5
      ctx.strokeStyle = borderCol
      ctx.stroke()

      // Color dot + label
      ctx.beginPath()
      ctx.arc(tx + 20, ty + 23, 4.5, 0, Math.PI * 2)
      ctx.fillStyle = k.color
      ctx.fill()

      ctx.font = `800 10.5px ${fontStack}`
      ctx.fillStyle = subtle
      ctx.fillText(k.label, tx + 32, ty + 27)

      // Value
      ctx.font = `800 30px ${fontStack}`
      ctx.fillStyle = ink
      ctx.fillText(k.value, tx + 16, ty + 64)

      // Sub badge
      ctx.font = `700 11px ${fontStack}`
      const subText = truncateToWidth(ctx, k.sub, tileW - 140)
      const sw = ctx.measureText(subText).width + 16
      rr(ctx, tx + tileW - sw - 14, ty + 42, sw, 24, 12)
      ctx.fillStyle = pillBg
      ctx.fill()
      ctx.fillStyle = muted
      ctx.fillText(subText, tx + tileW - sw - 6, ty + 58)
    })

    // Bottom Visual Strip (Chart + Top 3 Quiz Modes)
    const stripY = 442
    const stripH = 136
    const stripGap = 18
    const panelW = (innerW - stripGap) / 2

    drawMiniBarChartPanel(ctx, {
      x: innerX,
      y: stripY,
      w: panelW,
      h: stripH,
      data,
      panelBg: statBg,
      borderCol,
      ink,
      subtle,
      emptyBar,
      fontStack,
    })

    drawTopModesPanel(ctx, {
      x: innerX + panelW + stripGap,
      y: stripY,
      w: panelW,
      h: stripH,
      data,
      panelBg: statBg,
      borderCol,
      ink,
      muted,
      subtle,
      trackBg,
      fontStack,
    })

    // Footer strip
    ctx.font = `600 13px ${fontStack}`
    ctx.fillStyle = subtle
    ctx.fillText('aayahplay · Live Interactive Quran & Islamic Quizzes', innerX, 608)

    ctx.font = `700 13px ${fontStack}`
    ctx.fillStyle = muted
    const credit = 'Built by Ibn Salman'
    ctx.fillText(credit, innerX + innerW - ctx.measureText(credit).width, 608)
  } else {
    // ==================== 1:1 SQUARE (1080 x 1080) ====================
    // Top bar
    ctx.font = `800 36px ${fontStack}`
    ctx.fillStyle = ink
    ctx.fillText('aayah', innerX, 114)
    const aayahW = ctx.measureText('aayah').width
    ctx.fillStyle = '#3B66F5'
    ctx.fillText('play', innerX + aayahW, 114)
    const playW = ctx.measureText('play').width

    const pillX = innerX + aayahW + playW + 18
    ctx.font = `800 11.5px ${fontStack}`
    const tagText = 'PLATFORM ANALYSIS'
    const tagW = ctx.measureText(tagText).width + 26
    rr(ctx, pillX, 88, tagW, 30, 15)
    ctx.fillStyle = badgeBg
    ctx.fill()
    ctx.fillStyle = badgeText
    ctx.fillText(tagText, pillX + 13, 107)

    // Date range pill right
    ctx.font = `700 13.5px ${fontStack}`
    const rText = truncateToWidth(ctx, rangeMeta, 290)
    const rW = ctx.measureText(rText).width + 28
    rr(ctx, innerX + innerW - rW, 86, rW, 34, 17)
    ctx.fillStyle = pillBg
    ctx.fill()
    ctx.fillStyle = muted
    ctx.fillText(rText, innerX + innerW - rW + 14, 108)

    // Editorial Headline & Summary
    ctx.font = `800 46px ${fontStack}`
    ctx.fillStyle = ink
    ctx.fillText('aayahplay Platform', innerX, 184)
    ctx.fillText('Summary', innerX, 234)

    ctx.font = `500 19px ${fontStack}`
    ctx.fillStyle = muted
    drawWrappedText(ctx, summaryLine, innerX, 272, innerW, 28, 2)

    // 6 KPI Bento Tiles (2x3)
    const cols = 2
    const gapX = 18
    const gapY = 16
    const tileW = (innerW - gapX) / cols
    const tileH = 98
    const gridTop = 342

    kpis.forEach((k, idx) => {
      const col = idx % cols
      const row = Math.floor(idx / cols)
      const tx = innerX + col * (tileW + gapX)
      const ty = gridTop + row * (tileH + gapY)

      rr(ctx, tx, ty, tileW, tileH, 20)
      ctx.fillStyle = statBg
      ctx.fill()
      ctx.lineWidth = 1.5
      ctx.strokeStyle = borderCol
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(tx + 22, ty + 27, 5, 0, Math.PI * 2)
      ctx.fillStyle = k.color
      ctx.fill()

      ctx.font = `800 11.5px ${fontStack}`
      ctx.fillStyle = subtle
      ctx.fillText(k.label, tx + 35, ty + 31)

      ctx.font = `800 36px ${fontStack}`
      ctx.fillStyle = ink
      ctx.fillText(k.value, tx + 18, ty + 76)

      ctx.font = `700 12px ${fontStack}`
      const subText = truncateToWidth(ctx, k.sub, tileW - 180)
      const sw = ctx.measureText(subText).width + 18
      rr(ctx, tx + tileW - sw - 16, ty + 52, sw, 26, 13)
      ctx.fillStyle = pillBg
      ctx.fill()
      ctx.fillStyle = muted
      ctx.fillText(subText, tx + tileW - sw - 7, ty + 69)
    })

    // Daily Visitors Vertical Column Chart Panel
    drawMiniBarChartPanel(ctx, {
      x: innerX,
      y: 684,
      w: innerW,
      h: 148,
      data,
      panelBg: statBg,
      borderCol,
      ink,
      subtle,
      emptyBar,
      fontStack,
    })

    // Top 3 Quiz Modes Panel
    drawTopModesPanel(ctx, {
      x: innerX,
      y: 846,
      w: innerW,
      h: 130,
      data,
      panelBg: statBg,
      borderCol,
      ink,
      muted,
      subtle,
      trackBg,
      fontStack,
    })

    // Footer Strip
    ctx.font = `600 14px ${fontStack}`
    ctx.fillStyle = subtle
    ctx.fillText('aayahplay · Live Interactive Quran & Islamic Quizzes', innerX, 1009)

    ctx.font = `700 14px ${fontStack}`
    ctx.fillStyle = muted
    const credit = 'Built by Ibn Salman'
    ctx.fillText(credit, innerX + innerW - ctx.measureText(credit).width, 1009)
  }

  ctx.restore()

  // Outer card hairline border drawn cleanly over clip edge
  rr(ctx, cardX, cardY, cardW, cardH, isSquare ? 32 : 28)
  ctx.lineWidth = 2
  ctx.strokeStyle = borderCol
  ctx.stroke()
}

export function AdminShareCardModal({ open, onClose, data, range }: AdminShareCardModalProps) {
  const [aspect, setAspect] = useState<ShareCardAspect>('16:9')
  const [isDarkCard, setIsDarkCard] = useState(false)
  const [customNote, setCustomNote] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [rendering, setRendering] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [canNativeShare, setCanNativeShare] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showStatus = useCallback((msg: string) => {
    setStatusMsg(msg)
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current)
    statusTimerRef.current = setTimeout(() => setStatusMsg(''), 2800)
  }, [])

  // Sync card theme default to current page theme & check share capability on open
  useEffect(() => {
    if (!open || typeof document === 'undefined') return
    setIsDarkCard(document.documentElement.classList.contains('dark'))
    setCanNativeShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function')
  }, [open])

  // Escape key & body scroll lock
  useEffect(() => {
    if (!open || typeof document === 'undefined') return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current)
    }
  }, [])

  // Render preview directly from offscreen canvas so preview is 100% pixel-identical to PNG export
  useEffect(() => {
    if (!open) return
    let cancelled = false
    setRendering(true)

    const canvas = canvasRef.current ?? document.createElement('canvas')
    canvasRef.current = canvas

    void renderAdminAnalysisCard(canvas, {
      data,
      isDark: isDarkCard,
      aspect,
      customNote,
    }).then(() => {
      if (cancelled) return
      try {
        setPreviewUrl(canvas.toDataURL('image/png'))
      } catch {
        setPreviewUrl('')
      } finally {
        setRendering(false)
      }
    })

    return () => {
      cancelled = true
    }
  }, [open, data, isDarkCard, aspect, customNote])

  const getPngBlob = useCallback(async (): Promise<Blob | null> => {
    const canvas = canvasRef.current
    if (!canvas) return null
    await renderAdminAnalysisCard(canvas, {
      data,
      isDark: isDarkCard,
      aspect,
      customNote,
    })
    return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/png'))
  }, [data, isDarkCard, aspect, customNote])

  const fileName = `aayahplay-platform-analysis-${range}-${data.today.date}.png`

  const handleDownload = useCallback(async () => {
    const blob = await getPngBlob()
    if (!blob) {
      showStatus('Could not generate PNG.')
      return
    }
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    showStatus('PNG downloaded!')
  }, [fileName, getPngBlob, showStatus])

  const handleCopyImage = useCallback(async () => {
    const blob = await getPngBlob()
    if (!blob) {
      showStatus('Could not generate PNG.')
      return
    }
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        await handleDownload()
        return
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      showStatus('PNG copied to clipboard!')
    } catch {
      showStatus('Clipboard blocked — try Export PNG.')
    }
  }, [getPngBlob, handleDownload, showStatus])

  const handleShare = useCallback(async () => {
    const blob = await getPngBlob()
    if (!blob) {
      showStatus('Could not generate PNG.')
      return
    }
    try {
      const file = new File([blob], fileName, { type: 'image/png' })
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `aayahplay Platform Summary (${data.rangeLabel})`,
          text: customNote.trim() || buildDefaultSummary(data),
          files: [file],
        })
        showStatus('Shared!')
        return
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
    }
    await handleDownload()
  }, [customNote, data, fileName, getPngBlob, handleDownload, showStatus])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-card-modal-title"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#E4E7EC] bg-white shadow-[0_32px_80px_-24px_rgba(16,24,40,0.45)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E4E7EC] px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF4FF] text-[#3B66F5]">
              <FlatIcon className="h-[18px] w-[18px]">
                <rect x="3" y="4" width="18" height="16" rx="2.5" />
                <circle cx="8.5" cy="9.5" r="1.5" />
                <path d="M21 15l-4.5-4.5L7 20" />
              </FlatIcon>
            </span>
            <div>
              <h2
                id="share-card-modal-title"
                className="text-base font-extrabold tracking-[-0.02em] text-[#101828]"
              >
                Export Platform Summary Card
              </h2>
              <p className="text-xs font-medium text-[#667085]">
                Shareable PNG snapshot for {data.rangeLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#667085] transition-colors hover:border-[#3B66F5] hover:text-[#101828]"
          >
            <FlatIcon className="h-4 w-4">
              <path d="M18 6L6 18M6 6l12 12" />
            </FlatIcon>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Aspect Ratio Toggle */}
            <div className="flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-[#F4F1EA] p-1">
              {(
                [
                  { id: '16:9', label: '16:9 Landscape' },
                  { id: '1:1', label: '1:1 Square' },
                ] as const
              ).map(opt => {
                const active = aspect === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAspect(opt.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                      active
                        ? 'bg-white text-[#101828] shadow-sm'
                        : 'text-[#667085] hover:text-[#101828]'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            {/* Card Theme Toggle */}
            <div className="flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-[#F4F1EA] p-1">
              <button
                type="button"
                onClick={() => setIsDarkCard(false)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                  !isDarkCard
                    ? 'bg-white text-[#101828] shadow-sm'
                    : 'text-[#667085] hover:text-[#101828]'
                }`}
              >
                Light Card
              </button>
              <button
                type="button"
                onClick={() => setIsDarkCard(true)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                  isDarkCard
                    ? 'bg-[#101828] text-white shadow-sm'
                    : 'text-[#667085] hover:text-[#101828]'
                }`}
              >
                Dark Card
              </button>
            </div>
          </div>

          {/* Optional Editable Summary Note */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="share-card-note"
                className="text-[11px] font-extrabold tracking-[0.08em] text-[#475467] uppercase"
              >
                Summary Subtitle (optional)
              </label>
              {customNote && (
                <button
                  type="button"
                  onClick={() => setCustomNote('')}
                  className="text-[11px] font-bold text-[#3B66F5] hover:underline"
                >
                  Reset to auto
                </button>
              )}
            </div>
            <input
              id="share-card-note"
              type="text"
              maxLength={180}
              value={customNote}
              onChange={e => setCustomNote(e.target.value)}
              placeholder={buildDefaultSummary(data)}
              className="w-full rounded-2xl border border-[#D0D5DD] bg-[#FAF9F6] px-4 py-2.5 text-xs font-semibold text-[#101828] transition-colors focus:border-[#3B66F5] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#3B66F5]/12"
            />
          </div>

          {/* Live Pixel-Identical PNG Preview */}
          <div className="flex items-center justify-center rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-3 sm:p-4">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`aayahplay platform analysis card preview (${aspect})`}
                className={`w-full rounded-xl shadow-[0_14px_38px_-20px_rgba(16,24,40,0.35)] transition-opacity ${
                  aspect === '1:1' ? 'max-w-[440px]' : 'max-w-full'
                } ${rendering ? 'opacity-60' : 'opacity-100'}`}
              />
            ) : (
              <div className="flex h-64 w-full items-center justify-center text-xs font-bold text-[#667085]">
                Generating card preview…
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col items-stretch justify-between gap-3 border-t border-[#E4E7EC] bg-[#FAF9F6] px-4 py-3.5 sm:flex-row sm:items-center sm:px-6 sm:py-4">
          <p className="text-center text-xs font-bold text-[#047857] sm:text-left">
            {statusMsg || (
              <span className="font-medium text-[#667085]">
                {aspect === '16:9' ? '1200 × 675 px PNG' : '1080 × 1080 px PNG'} · Ready to share
              </span>
            )}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
            <button
              type="button"
              onClick={() => void handleCopyImage()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-bold text-[#101828] transition-colors hover:border-[#3B66F5] hover:text-[#3B66F5]"
            >
              <FlatIcon className="h-3.5 w-3.5">
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15V5a2 2 0 0 1 2-2h10" />
              </FlatIcon>
              Copy PNG
            </button>

            {canNativeShare && (
              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-bold text-[#101828] transition-colors hover:border-[#3B66F5] hover:text-[#3B66F5]"
              >
                <FlatIcon className="h-3.5 w-3.5">
                  <circle cx="18" cy="5" r="2.5" />
                  <circle cx="6" cy="12" r="2.5" />
                  <circle cx="18" cy="19" r="2.5" />
                  <path d="M8.2 10.9l7.6-4.8M8.2 13.1l7.6 4.8" />
                </FlatIcon>
                Share
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleDownload()}
              className="btn-slide inline-flex items-center gap-1.5 rounded-full bg-[#3B66F5] px-5 py-2 text-xs font-extrabold text-white shadow-[0_10px_22px_-12px_rgba(59,102,245,0.7)] hover:bg-[#2E55DC]"
            >
              <FlatIcon className="h-3.5 w-3.5">
                <path d="M12 4v11" />
                <path d="M7.5 11.5L12 16l4.5-4.5" />
                <path d="M5 20h14" />
              </FlatIcon>
              Export PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
