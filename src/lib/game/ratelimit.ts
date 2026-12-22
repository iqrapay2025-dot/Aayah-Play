import { getStore } from '@/lib/game/store'

function getClientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for')
  if (xff) {
    const first = xff.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = req.headers.get('x-real-ip')?.trim()
  return realIp || 'local'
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
    await store.expire(key, windowSec + 5)
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
    }
  } catch {
    // Fail open if rate-limit store has a transient error
    return { allowed: true, remaining: limit }
  }
}
