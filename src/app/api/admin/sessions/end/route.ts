import { isAdminAuthenticated } from '@/lib/analytics/admin-auth'
import { recordRoomClosed } from '@/lib/analytics/admin-metrics'
import { captureServerEvent } from '@/lib/analytics/posthog-server'
import { isBodyTooLarge } from '@/lib/game/ratelimit'
import { getStore } from '@/lib/game/store'

export const dynamic = 'force-dynamic'

type StoredRoom = {
  questions?: unknown[]
  [key: string]: unknown
}

export async function POST(req: Request) {
  if (!isAdminAuthenticated(req)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (isBodyTooLarge(req, 4_000)) {
    return Response.json({ error: 'Payload too large' }, { status: 413 })
  }

  const body = await req.json().catch(() => ({}))
  const code = String(body?.code ?? '').replace(/\D/g, '').slice(0, 6)
  if (!/^\d{6}$/.test(code)) {
    return Response.json({ error: 'Invalid room code' }, { status: 400 })
  }

  const r = getStore()
  const k = `game:${code}`
  const room = await r.get<StoredRoom>(k)

  if (room) {
    const questionCount = Array.isArray(room.questions) ? room.questions.length : 20
    const boundedCount = Math.max(0, Math.min(questionCount, 50))
    const keysToDelete = [
      `${k}:names`,
      `${k}:avatars`,
      `${k}:teams`,
      `${k}:scores`,
      `${k}:prevScores`,
      `${k}:streaks`,
      `${k}:bestStreaks`,
      `${k}:correctCount`,
      `${k}:totalTimeMs`,
      `${k}:answeredCount`,
      `${k}:lastSeen`,
      `${k}:kicked`,
      `${k}:rsvp`,
    ]
    for (let i = 0; i < boundedCount; i += 1) {
      keysToDelete.push(`${k}:a${i}`, `${k}:pts${i}`, `${k}:times${i}`, `${k}:typed${i}`)
    }
    await r.del(...keysToDelete)
    await r.set(k, { ...room, closed: true, reactions: [] }, { ex: 60 })
  }

  await recordRoomClosed(code, { endedByAdmin: true })
  captureServerEvent('room_closed', 'admin', { code, endedByAdmin: true })

  return Response.json(
    { ok: true, code },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  )
}
