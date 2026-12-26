import { isAdminAuthenticated } from '@/lib/analytics/admin-auth'
import { getAdminDashboardData } from '@/lib/analytics/admin-metrics'
import { parseAdminDateRange } from '@/lib/analytics/posthog-query'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  if (!isAdminAuthenticated(req)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const sp = new URL(req.url).searchParams
  const range = parseAdminDateRange(sp.get('range'))
  const data = await getAdminDashboardData(range)
  return Response.json(data, {
    headers: {
      'Cache-Control': 'no-store',
    },
  })
}
