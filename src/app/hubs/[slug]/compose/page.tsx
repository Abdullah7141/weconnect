import { Composer } from '@/components/forms'
import { bySlug } from '@/server/hubs'
import { redirect } from 'next/navigation'
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params,
    h = await bySlug(slug)
  if (!h?.id || !['active', 'muted'].includes(h.status || '')) redirect('/hubs/' + slug)
  return (
    <section className="wrap py-12 max-w-3xl stack">
      <h1 className="text-3xl">Post in {h.name}</h1>
      <Composer id={h.id} back={'/hubs/' + slug + '/compose'} />
    </section>
  )
}
