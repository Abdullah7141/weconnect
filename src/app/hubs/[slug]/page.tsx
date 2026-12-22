import { Board } from '@/components/extended/board'
import { Images } from '@/components/images'
import { bySlug } from '@/server/hubs'
import { transaction } from '@/server/db'
import { configured, demo } from '@/server/config'
import { viewer } from '@/server/supabase'
import { notFound } from 'next/navigation'
import { Action, Fields } from '@/components/action'
import { act } from '@/server/actions'
import { Feed } from '@/components/feed'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ tab?: string; sort?: string }>
}
export async function generateMetadata({ params }: Props) {
  const h = await bySlug((await params).slug)
  return { title: h?.name, description: h?.description }
}
export default async function Hub({ params, searchParams }: Props) {
  const { slug } = await params,
    h = (await bySlug(slug)) ?? notFound(),
    user = await viewer(),
    back = '/hubs/' + slug
  const { tab = 'Discussions', sort } = await searchParams
  const joined = ['active', 'muted'].includes(h.status || '')
  const visible = joined || h.type === 'public' || h.staff
  const children = h.id
    ? await transaction((q) => q`select name,slug from hubs where parent_hub_id=${h.id!}`)
    : []
  const people =
    h.id && visible
      ? await transaction(
          (q) =>
            q`select username,display_name,headline from users join hub_members on user_id=id where hub_id=${h.id!} and status='active' limit 50`,
        )
      : []
  const [activity] =
    h.id && visible ? await transaction((q) => q`select wc.active_count(${h.id!}) n`) : []
  return (
    <section className="wrap py-10 stack">
      <Link href="/hubs" className="link">
        ← All hubs
      </Link>
      {h.id && <Images kind="hub" id={h.id} />}
      <header className="panel stack !bg-[var(--soft)]">
        <p>
          {h.type || 'Public'} · {h.member_count} members{' '}
          {activity && ' · ' + activity.n + ' active this week'}
        </p>
        <h1 className="text-4xl">{h.name}</h1>
        <p>{h.description}</p>
        <div className="flex gap-3 flex-wrap items-center">
          {!user ? (
            <>
              <Button asChild>
                <Link href="/sign-up">Sign up to join</Link>
              </Button>
              {demo && (
                <Action op="demo" back="/">
                  Try demo
                </Action>
              )}
            </>
          ) : joined ? (
            <Button asChild>
              <Link href={back + '/compose'}>Create post</Link>
            </Button>
          ) : h.status ? (
            <span>{h.status}</span>
          ) : h.type === 'invite' && !h.invited ? (
            <span>Invitation required</span>
          ) : (
            <Action primary op="join" id={h.id} back={back}>
              {h.type === 'request' ? 'Request to join' : 'Join hub'}
            </Action>
          )}
          {h.owner && (
            <Link className="link" href={'/analytics?hub=' + slug}>
              Analytics
            </Link>
          )}
          {h.staff && (
            <Link className="link" href="/moderation">
              Reports
            </Link>
          )}
          {h.staff && (
            <Link className="link" href={back + '/settings'}>
              Hub settings
            </Link>
          )}
        </div>
      </header>
      <div className="grid gap-6 lg:grid-cols-[1fr_310px] items-start">
        <div className="stack">
          <nav className="flex flex-wrap gap-4 border-b border-line pb-4 text-sm">
            {['Discussions', 'Events', 'Jobs', 'Resources', 'Members'].map((v) => (
              <Link key={v} className={tab === v ? 'link' : ''} href={back + '?tab=' + v}>
                {v}
              </Link>
            ))}
          </nav>
          {!configured && !demo ? (
            <p>Community preview</p>
          ) : !visible ? (
            <p>Only members can view this hub’s activity.</p>
          ) : tab === 'Discussions' ? (
            <Feed hub={slug} back={back} sort={sort} />
          ) : tab === 'Members' ? (
            people.map((p) => (
              <Link className="panel" key={p.username} href={'/people/' + p.username}>
                {p.display_name} · @{p.username}
                <p>{p.headline}</p>
              </Link>
            ))
          ) : (
            <Board
              tab={tab === 'Jobs' || tab === 'Events' ? tab : 'Resources'}
              hub={h.id}
              slug={slug}
            />
          )}
        </div>
        <aside className="panel stack">
          <h3>Community rules</h3>
          <p>{h.rules}</p>
          <h3>Topics</h3>
          <div className="flex gap-1 flex-wrap">
            {h.tags.map((v) => (
              <span key={v} className="chip">
                {v}
              </span>
            ))}
          </div>
          {children.map((c) => (
            <Link className="link" href={'/hubs/' + c.slug} key={c.slug}>
              {c.name}
            </Link>
          ))}
          {joined && (
            <form action={act} className="stack">
              <Fields op="preference" id={h.id} back={back} />
              <label>
                Notifications
                <select name="value" defaultValue={h.frequency || 'all'}>
                  <option value="all">All activity</option>
                  <option value="mentions">Mentions only</option>
                  <option value="muted">Muted</option>
                </select>
              </label>
              <button className="link">Update preferences</button>
            </form>
          )}
        </aside>
      </div>
    </section>
  )
}
