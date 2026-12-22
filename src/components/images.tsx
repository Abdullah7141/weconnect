import Image from 'next/image'
import { transaction } from '@/server/db'
export async function Images({ id, kind }: { id: string; kind: 'hub' | 'post' | 'profile' }) {
  const rows = await transaction(
    (q) =>
      q`select id,alt from community_images where case ${kind}::text when 'post' then post_id when 'hub' then hub_id else profile_id end=${id} order by created_at`,
  )
  return rows.map((r) => (
    <Image
      key={r.id}
      unoptimized
      alt={r.alt}
      src={'/api/media/' + r.id}
      width={1200}
      height={600}
      className={
        kind === 'profile'
          ? 'size-24 object-cover rounded-full'
          : kind === 'hub'
            ? 'w-full h-48 object-cover rounded-xl'
            : 'w-full h-auto rounded-lg'
      }
    />
  ))
}
