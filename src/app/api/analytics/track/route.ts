import { recordPageView } from '@/lib/analytics/admin-metrics'
import { checkRateLimit, isBodyTooLarge } from '@/lib/game/ratelimit'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  if (isBodyTooLarge(req, 4_000)) {
    return Response.json({ error: 'Payload too large' }, { status: 413 })
  }
  const rl = await checkRateLimit(req, 'analytics_track', 120, 60)
  if (!rl.allowed) {
    return Response.json({ ok: true }) // Fail silently to avoid impacting UX
  }

  const body = await req.json().catch(() => ({}))
  const rawPath = typeof body.path === 'string' ? body.path : '/'
  const visitorId = typeof body.visitorId === 'string' ? body.visitorId : ''

  if (rawPath.startsWith('/admin') || rawPath.startsWith('/api')) {
    return Response.json({ ok: true })
  }

  const countryCode =
    req.headers.get('x-vercel-ip-country') ??
    req.headers.get('cf-ipcountry') ??
    req.headers.get('x-country-code')

  await recordPageView(rawPath, visitorId, countryCode)
  return Response.json({ ok: true })
}
