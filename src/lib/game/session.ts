export type TeamId = 'cobalt' | 'coral' | 'emerald' | 'marigold'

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
]

export type RoomSession = {
  host?: string
  id?: string
  name?: string
  avatar?: string
  team?: TeamId
  savedAt?: number
}

const MAX_AGE_MS = 2 * 60 * 60 * 1000
const keyFor = (code: string) => `aayah_room_${code.replace(/\D/g, '').slice(0, 6)}`

export function readSession(code: string): RoomSession | null {
  if (typeof window === 'undefined') return null
  const key = keyFor(code)
  for (const store of [window.sessionStorage, window.localStorage]) {
    try {
      const raw = store.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw) as RoomSession
      if (parsed.savedAt && Date.now() - parsed.savedAt > MAX_AGE_MS) {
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
  const key = keyFor(code)
  const payload = JSON.stringify({ ...session, savedAt: Date.now() })
  try {
    window.sessionStorage.setItem(key, payload)
  } catch {
    // Ignore storage quota errors
  }
  try {
    window.localStorage.setItem(key, payload)
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSession(code: string): void {
  if (typeof window === 'undefined') return
  const key = keyFor(code)
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // Ignore storage errors
  }
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignore storage errors
  }
}

export function formatRoomCode(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 6)
  return digits.length > 3 ? `${digits.slice(0, 3)} ${digits.slice(3)}` : digits
}
