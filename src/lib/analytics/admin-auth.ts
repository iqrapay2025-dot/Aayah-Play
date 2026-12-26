import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

export const ADMIN_COOKIE_NAME = 'aayah_admin_session'
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7 // 7 days

function getSecret(): string | null {
  const s = process.env.ADMIN_DASHBOARD_SECRET?.trim()
  return s && s.length >= 6 ? s : null
}

export function isAdminConfigured(): boolean {
  return Boolean(getSecret())
}

function sha256(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest()
}

export function verifyAdminPassword(input: string): boolean {
  const secret = getSecret()
  if (!secret || typeof input !== 'string' || !input.trim()) return false
  return timingSafeEqual(sha256(input.trim()), sha256(secret))
}

function signPayload(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload, 'utf8').digest('hex')
}

export function createAdminSessionToken(): string | null {
  const secret = getSecret()
  if (!secret) return null
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC
  const payload = String(exp)
  const sig = signPayload(payload, secret)
  return `${payload}.${sig}`
}

function parseCookieHeader(header: string | null, name: string): string | null {
  if (!header) return null
  const parts = header.split(';')
  for (const part of parts) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim())
    }
  }
  return null
}

export function isAdminAuthenticated(req: Request): boolean {
  const secret = getSecret()
  if (!secret) return false
  const token = parseCookieHeader(req.headers.get('cookie'), ADMIN_COOKIE_NAME)
  if (!token) return false
  const dot = token.indexOf('.')
  if (dot <= 0) return false
  const payload = token.slice(0, dot)
  const providedSig = token.slice(dot + 1)
  const exp = Number(payload)
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false
  const expectedSig = signPayload(payload, secret)
  const a = Buffer.from(providedSig, 'utf8')
  const b = Buffer.from(expectedSig, 'utf8')
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export function buildAdminCookieHeader(token: string): string {
  const isProd = process.env.NODE_ENV === 'production'
  const secure = isProd ? '; Secure' : ''
  return `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SEC}${secure}`
}

export function buildClearAdminCookieHeader(): string {
  const isProd = process.env.NODE_ENV === 'production'
  const secure = isProd ? '; Secure' : ''
  return `${ADMIN_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
}
