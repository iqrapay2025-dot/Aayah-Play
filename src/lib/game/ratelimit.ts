import { getStore } from '@/lib/game/store'

function sanitizeIp(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9.:_-]/g, '').slice(0, 64)
}

function getClientIp(req: Request): string {
  const candidates = [
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0],
    req.headers.get('cf-connecting-ip'),
    req.headers.get('x-real-ip'),
    req.headers.get('x-forwarded-for')?.split(',')[0],
  ]
  for (const candidate of candidates) {
    if (!candidate) continue
    const clean = sanitizeIp(candidate.trim())
    if (clean) return clean
  }
  return 'local'
}

export function isBodyTooLarge(req: Request, maxBytes = 100_000): boolean {
  const raw = req.headers.get('content-length')
  if (!raw) return false
  const len = Number(raw)
  return Number.isFinite(len) && len > maxBytes
}

export function sanitizeAudioUrl(raw: unknown): string | undefined {
  const value = String(raw ?? '').trim()
  if (!value || value.length > 300) return undefined
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'https:') return undefined
    if (parsed.hostname !== 'cdn.islamic.network') return undefined
    return parsed.toString()
  } catch {
    return undefined
  }
}

export function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '')
}

export async function checkRateLimit(
  req: Request,
  bucket: string,
  limit: number,
  windowSec: number
): Promise<{ allowed: boolean; remaining: number }> {
  try {
    const store = getStore()
    const ip = getClientIp(req)
    const windowId = Math.floor(Date.now() / (windowSec * 1000))
    const key = `rl:${bucket}:${windowId}`
    const count = await store.hincrby(key, ip, 1)
    if (count === 1) {
      await store.expire(key, windowSec + 5)
    }
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
    }
  } catch {
    // Fail open if rate-limit store has a transient error
    return { allowed: true, remaining: limit }
  }
}
