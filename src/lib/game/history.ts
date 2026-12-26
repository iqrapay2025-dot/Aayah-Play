'use client'

const HISTORY_KEY = 'aayahplay_recent_qkeys'
const MAX_HISTORY_KEYS = 1000

export function readRecentQuestionKeys(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(-MAX_HISTORY_KEYS)
  } catch {
    return []
  }
}

export function recordRecentQuestionKeys(keys: string[]): void {
  if (typeof window === 'undefined' || !Array.isArray(keys) || keys.length === 0) return
  try {
    const existing = readRecentQuestionKeys()
    const merged: string[] = []
    const seen = new Set<string>()
    for (const k of [...existing, ...keys]) {
      if (typeof k !== 'string') continue
      const trimmed = k.trim()
      if (!trimmed || seen.has(trimmed)) continue
      seen.add(trimmed)
      merged.push(trimmed)
    }
    window.localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(merged.slice(-MAX_HISTORY_KEYS))
    )
  } catch {
    // Ignore storage quota or access errors
  }
}
