import { bySlug } from '@/server/hubs'
import { transaction } from '@/server/db'
import { HubForm } from '@/components/forms'
import { notFound } from 'next/navigation'
import { Action, Fields } from '@/components/action'
import { act } from '@/server/actions'
import Link from 'next/link'
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params,
    h = await bySlug(slug)
  if (!h?.id || !h.staff) notFound()
  const id = h.id,
    back = '/hubs/' + slug + '/settings'
  const rows = await transaction(
    (q) =>
      q`select m.*,u.display_name from hub_members m left join users u on u.id=m.user_id where hub_id=${id} order by joined_at desc limit 100`,
  )
  return (
    <section className="wrap max-w-2xl py-10 stack">
      <Link className="link" href={'/hubs/' + slug}>
        ← {h.name}
      </Link>
      <h1 className="text-3xl">Hub settings</h1>
      <article className="panel stack">
        <h3>Members & requests</h3>
        {rows.map((m) => (
          <div key={m.user_id} className="flex flex-wrap gap-3 items-center justify-between">
            <span>
              {m.display_name || m.user_id} · {m.role}
            </span>
            {m.status === 'pending' ? (
              <Action op="moderate" id={id} other={m.user_id} value="approve" back={back}>
                Approve
              </Action>
            ) : (
              h.owner &&
              m.role !== 'owner' && (
                <Action
                  op="moderate"
                  id={id}
                  other={m.user_id}
                  value={m.role === 'member' ? 'promote' : 'demote'}
                  back={back}
                >
                  {m.role === 'member' ? 'Make moderator' : 'Remove moderator'}
                </Action>
              )
            )}
          </div>
        ))}
        {h.type === 'invite' && (
          <form action={act}>
            <Fields op="invite" id={id} back={back} />
            <label>
              Invite by member ID
              <input name="other" required />
            </label>
            <button className="link">Invite for 7 days</button>
          </form>
        )}
      </article>
      {h.owner && !h.parent_hub_id && (
        <Link href={'/hubs/new?parent=' + id} className="link">
          Create sub-hub
        </Link>
      )}
      {h.owner && (
        <HubForm
          p={{
            id,
            name: h.name,
            slug,
            industry: h.industry || '',
            description: h.description,
            rules: h.rules,
            type: h.type || '',
            tags: h.tags.join(', '),
            location: h.location || '',
          }}
        />
      )}
    </section>
  )
}
