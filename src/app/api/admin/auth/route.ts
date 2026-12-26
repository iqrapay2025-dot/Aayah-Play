import {
  buildAdminCookieHeader,
  buildClearAdminCookieHeader,
  createAdminSessionToken,
  isAdminAuthenticated,
  isAdminConfigured,
  verifyAdminPassword,
} from '@/lib/analytics/admin-auth'
import { checkRateLimit, isBodyTooLarge } from '@/lib/game/ratelimit'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  return Response.json({
    configured: isAdminConfigured(),
    authenticated: isAdminAuthenticated(req),
  })
}

export async function POST(req: Request) {
  if (!isAdminConfigured()) {
    return Response.json(
      { error: 'ADMIN_DASHBOARD_SECRET is not configured on the server.' },
      { status: 503 }
    )
  }
  if (isBodyTooLarge(req, 2_000)) {
    return Response.json({ error: 'Payload too large' }, { status: 413 })
  }
  const rl = await checkRateLimit(req, 'admin_login', 10, 900)
  if (!rl.allowed) {
    return Response.json(
      { error: 'Too many login attempts. Please wait 15 minutes.' },
      { status: 429 }
    )
  }

  const body = await req.json().catch(() => ({}))
  const password = typeof body.password === 'string' ? body.password : ''
  if (!verifyAdminPassword(password)) {
    return Response.json({ error: 'Invalid admin password.' }, { status: 401 })
  }

  const token = createAdminSessionToken()
  if (!token) {
    return Response.json({ error: 'Could not create session.' }, { status: 500 })
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': buildAdminCookieHeader(token),
    },
  })
}

export async function DELETE() {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': buildClearAdminCookieHeader(),
    },
  })
}
