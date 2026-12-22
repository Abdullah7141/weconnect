import { transaction } from '@/server/db'
import { download } from '@/server/media'
import { z } from 'zod'
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id).data
  if (!id) return new Response(null, { status: 404 })
  const [row] = await transaction(
    (q) =>
      q`select path from files where download_id=${id} and mime='application/pdf' and wc.can_sign(path)`,
  )
  return row ? download(row.path) : new Response(null, { status: 404 })
}
