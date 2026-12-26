import { isAdminAuthenticated } from '@/lib/analytics/admin-auth'
import { getAdminDashboardData } from '@/lib/analytics/admin-metrics'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  if (!isAdminAuthenticated(req)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const data = await getAdminDashboardData()
  return Response.json(data, {
    headers: {
      'Cache-Control': 'no-store',
    },
  })
}
