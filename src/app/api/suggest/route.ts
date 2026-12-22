import { transaction } from '@/server/db'
import { configured, demo } from '@/server/config'
export async function GET(request: Request) {
  const term = new URL(request.url).searchParams.get('q')?.trim().slice(0, 80)
  if (!term || term.length < 2 || (!configured && !demo)) return Response.json([])
  const rows = await transaction(
    (q) =>
      q`select label from wc.search(${term},'Hubs','') union all select label from wc.search(${term},'Members','') limit 10`,
  )
  return Response.json(
    rows.map((r) => r.label),
    { headers: { 'Cache-Control': 'private,no-store' } },
  )
}
