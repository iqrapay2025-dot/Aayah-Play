export type TeamId =
  | 'cobalt'
  | 'coral'
  | 'emerald'
  | 'marigold'
  | 'indigo'
  | 'teal'
  | 'crimson'
  | 'amber'
  | 'slate'
  | 'plum'
  | 'ocean'
  | 'olive'

export type TeamMeta = {
  id: TeamId
  label: string
  bg: string
  soft: string
  text: string
  border: string
}

export const TEAMS: TeamMeta[] = [
  { id: 'cobalt', label: 'Cobalt', bg: '#196CFF', soft: '#EEF4FF', text: '#196CFF', border: '#93C5FD' },
  { id: 'coral', label: 'Coral', bg: '#FF5A5F', soft: '#FFE4DE', text: '#D92D20', border: '#FCA5A5' },
  { id: 'emerald', label: 'Emerald', bg: '#0F9D7A', soft: '#D1FAE5', text: '#047857', border: '#6EE7B7' },
  { id: 'marigold', label: 'Marigold', bg: '#F5A623', soft: '#FEF3C7', text: '#92400E', border: '#FCD34D' },
  { id: 'indigo', label: 'Indigo', bg: '#4F46E5', soft: '#EEF2FF', text: '#4338CA', border: '#A5B4FC' },
  { id: 'teal', label: 'Teal', bg: '#0D9488', soft: '#CCFBF1', text: '#0F766E', border: '#5EEAD4' },
  { id: 'crimson', label: 'Crimson', bg: '#DC2626', soft: '#FEE2E2', text: '#B91C1C', border: '#FCA5A5' },
  { id: 'amber', label: 'Amber', bg: '#D97706', soft: '#FEF3C7', text: '#92400E', border: '#FCD34D' },
  { id: 'slate', label: 'Slate', bg: '#475467', soft: '#F2F4F7', text: '#344054', border: '#D0D5DD' },
  { id: 'plum', label: 'Plum', bg: '#9333EA', soft: '#F3E8FF', text: '#7E22CE', border: '#D8B4FE' },
  { id: 'ocean', label: 'Ocean', bg: '#0284C7', soft: '#E0F2FE', text: '#0369A1', border: '#7DD3FC' },
  { id: 'olive', label: 'Olive', bg: '#65A30D', soft: '#ECFCCB', text: '#4D7C0F', border: '#BEF264' },
]

export const MAX_TEAM_COUNT = TEAMS.length

export function getActiveTeams(count: number): TeamMeta[] {
  const safe = Number.isFinite(count)
    ? Math.max(2, Math.min(TEAMS.length, Math.floor(count)))
    : 2
  return TEAMS.slice(0, safe)
}

export type RoomSession = {
  host?: string
  id?: string
  rsvpId?: string
  name?: string
  avatar?: string
  team?: TeamId
  savedAt?: number
  expiresAt?: number
}

export type LastActiveRoom = {
  code: string
  name?: string
  isHost: boolean
  savedAt: number
  expiresAt?: number
}

const MAX_AGE_MS = 2 * 60 * 60 * 1000
const LAST_ROOM_KEY = 'aayah_last_room'
const keyFor = (code: string) => `aayah_room_${code.replace(/\D/g, '').slice(0, 6)}`

function isExpired(savedAt?: number, expiresAt?: number): boolean {
  if (typeof expiresAt === 'number' && Number.isFinite(expiresAt) && expiresAt > 0) {
    return Date.now() > expiresAt
  }
  return Boolean(savedAt && Date.now() - savedAt > MAX_AGE_MS)
}

export function readLastActiveRoom(): LastActiveRoom | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LAST_ROOM_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as LastActiveRoom
    const cleanCode = String(parsed?.code ?? '').replace(/\D/g, '').slice(0, 6)
    if (cleanCode.length !== 6) return null
    if (isExpired(parsed.savedAt, parsed.expiresAt)) {
      window.localStorage.removeItem(LAST_ROOM_KEY)
      return null
    }
    return {
      code: cleanCode,
      ...(parsed.name ? { name: parsed.name } : {}),
      isHost: Boolean(parsed.isHost),
      savedAt: parsed.savedAt || Date.now(),
      ...(parsed.expiresAt ? { expiresAt: parsed.expiresAt } : {}),
    }
  } catch {
    return null
  }
}

export function readSession(code: string): RoomSession | null {
  if (typeof window === 'undefined') return null
  const key = keyFor(code)
  for (const store of [window.sessionStorage, window.localStorage]) {
    try {
      const raw = store.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw) as RoomSession
      if (isExpired(parsed.savedAt, parsed.expiresAt)) {
        store.removeItem(key)
        continue
      }
      return parsed
    } catch {
      // Ignore storage access errors
    }
  }
  return null
}

export function writeSession(code: string, session: RoomSession): void {
  if (typeof window === 'undefined') return
  const cleanCode = code.replace(/\D/g, '').slice(0, 6)
  const key = keyFor(cleanCode)
  const now = Date.now()
  const payload = JSON.stringify({
    ...session,
    savedAt: now,
    ...(session.expiresAt ? { expiresAt: session.expiresAt } : {}),
  })
  try {
    window.sessionStorage.setItem(key, payload)
  } catch {
    // Ignore storage quota errors
  }
  try {
    window.localStorage.setItem(key, payload)
    if (cleanCode.length === 6 && (session.host || session.id)) {
      const lastRoom: LastActiveRoom = {
        code: cleanCode,
        ...(session.name ? { name: session.name } : {}),
        isHost: Boolean(session.host),
        savedAt: now,
        ...(session.expiresAt ? { expiresAt: session.expiresAt } : {}),
      }
      window.localStorage.setItem(LAST_ROOM_KEY, JSON.stringify(lastRoom))
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSession(code: string): void {
  if (typeof window === 'undefined') return
  const cleanCode = code.replace(/\D/g, '').slice(0, 6)
  const key = keyFor(cleanCode)
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // Ignore storage errors
  }
  try {
    window.localStorage.removeItem(key)
    const lastRaw = window.localStorage.getItem(LAST_ROOM_KEY)
    if (lastRaw) {
      const parsed = JSON.parse(lastRaw) as { code?: string }
      if (parsed?.code === cleanCode) {
        window.localStorage.removeItem(LAST_ROOM_KEY)
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export function formatRoomCode(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 6)
  return digits.length > 3 ? `${digits.slice(0, 3)} ${digits.slice(3)}` : digits
}
