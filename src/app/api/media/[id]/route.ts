import { transaction } from '@/server/db'
import { imageResponse } from '@/server/media'
import { z } from 'zod'
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id).data
  if (!id) return new Response(null, { status: 404 })
  const [row] = await transaction((q) => q`select path from community_images where id=${id}`)
  return row ? imageResponse(row.path) : new Response(null, { status: 404 })
}
