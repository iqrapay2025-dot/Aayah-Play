export const LOBBY_UNLOCK_BEFORE_MS = 15 * 60 * 1000

export function formatScheduledDateTime(epochMs: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(new Date(epochMs))
  } catch {
    return new Date(epochMs).toLocaleString()
  }
}

export function formatShortTime(epochMs: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(epochMs))
  } catch {
    return new Date(epochMs).toLocaleTimeString()
  }
}

export function getCountdownParts(
  targetMs: number,
  nowMs: number
): {
  totalMs: number
  days: number
  hours: number
  minutes: number
  seconds: number
} {
  const totalMs = Math.max(0, targetMs - nowMs)
  const totalSeconds = Math.floor(totalMs / 1000)
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return { totalMs, days, hours, minutes, seconds }
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

function formatIcsUtc(epochMs: number): string {
  const d = new Date(epochMs)
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${d.getUTCFullYear()}` +
    `${pad(d.getUTCMonth() + 1)}` +
    `${pad(d.getUTCDate())}T` +
    `${pad(d.getUTCHours())}` +
    `${pad(d.getUTCMinutes())}` +
    `${pad(d.getUTCSeconds())}Z`
  )
}

export function buildQuizIcs(opts: {
  title: string
  code: string
  scheduledFor: number
  joinUrl: string
  durationMinutes?: number
}): string {
  const cleanCode = opts.code.replace(/\D/g, '').slice(0, 6)
  const displayCode =
    cleanCode.length > 3 ? `${cleanCode.slice(0, 3)} ${cleanCode.slice(3)}` : cleanCode
  const durationMinutes = Math.max(5, Math.min(240, opts.durationMinutes ?? 30))
  const startMs = opts.scheduledFor
  const endMs = startMs + durationMinutes * 60 * 1000
  const nowMs = Date.now()
  const title = opts.title.trim() || 'Live Quiz'
  const summary = `${title} (aayahplay Live Quiz)`
  const description = [
    `Join live quiz: ${title}`,
    `Room code: ${displayCode}`,
    `Join link: ${opts.joinUrl}`,
    `The waiting room opens automatically 15 minutes before start.`,
  ].join('\n')

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//aayahplay//Quiz Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:aayahplay-${cleanCode}-${startMs}@aayahplay.vercel.app`,
    `DTSTAMP:${formatIcsUtc(nowMs)}`,
    `DTSTART:${formatIcsUtc(startMs)}`,
    `DTEND:${formatIcsUtc(endMs)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(opts.joinUrl)}`,
    `URL:${opts.joinUrl}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Waiting room is now open for ${title}. Join with code ${displayCode}.`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return `${lines.join('\r\n')}\r\n`
}

export function downloadQuizIcs(opts: {
  title: string
  code: string
  scheduledFor: number
  joinUrl: string
  durationMinutes?: number
}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const cleanCode = opts.code.replace(/\D/g, '').slice(0, 6) || 'quiz'
  const ics = buildQuizIcs(opts)
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `aayahplay-${cleanCode}.ics`
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
