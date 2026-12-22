import { demo } from '@/server/config'
import { Do } from './extended/forms'
import { transaction, member } from '@/server/db'
import { viewer } from '@/server/supabase'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Action } from './action'
import { Feed, path } from './feed'
import { Cards } from './hubs'
import { hubs } from '@/server/hubs'
export default async function Home({
  filter = '',
  alerts = false,
  saved = false,
  sort,
}: {
  filter?: string
  alerts?: boolean
  saved?: boolean
  sort?: string
}) {
  const profile = await member()
  if (!profile) redirect('/sign-in')
  const [me] = await transaction(
    (q) =>
      q`select wc.admin() admin,wc.employer() employer,exists(select from hubs where wc.staff(id)) staff,role_title,industry,onboarded_at from users join user_settings on users.id=user_id where id=auth.uid()`,
  )
  if (!me?.onboarded_at) redirect('/onboarding')
  const joined = await transaction(
    (q) =>
      q`select name,slug from hubs join hub_members on hub_id=hubs.id where user_id=auth.uid() and status in ('active','muted') order by name limit 30`,
  )
  const rows = alerts
    ? await transaction(
        (q) =>
          q`select n.payload,n.id,n.type,n.read_at,p.title,p.id pid,h.slug from notifications n left join posts p on p.id::text=n.payload->>'post' left join hubs h on h.id=p.hub_id where n.user_id=auth.uid() and (${filter}='' or n.type=${filter}) order by n.created_at desc limit 40`,
      )
    : []
  const recommendations =
    !alerts && !saved && !joined.length
      ? (await hubs())
          .sort((a, b) => {
            function score(h: typeof a) {
              return (me.industry + ' ' + me.role_title)
                .toLowerCase()
                .split(/\s+/)
                .filter((v) => v.length > 2 && (h.name + ' ' + h.tags).toLowerCase().includes(v))
                .length
            }
            return score(b) - score(a)
          })
          .slice(0, 4)
      : []
  return (
    <div className="wrap py-10 grid md:grid-cols-[240px_1fr] gap-8 min-h-[80vh] items-start">
      <aside className="panel stack">
        <Link className="link" href={'/people/' + profile.username}>
          {profile.display_name}
        </Link>
        <Link href="/profile">Edit profile</Link>
        <Link href="/home">Home</Link>
        <Link href="/notifications">Notifications</Link>
        <Link href="/saved">Saved posts</Link>
        <Link href="/messages">Messages</Link>
        <Link href="/analytics">Analytics</Link>
        {me.staff && <Link href="/moderation">Reports queue</Link>}
        {me.admin && <Link href="/admin">Admin console</Link>}
        {demo && (
          <details>
            <summary>Demo role</summary>
            <p>Current role · {me.admin ? 'Admin' : me.employer ? 'Employer' : 'Member'}</p>
            <div className="flex gap-2 flex-wrap">
              {['member', 'employer', 'admin'].map((v) => (
                <Do key={v} op="demoRole" value={v} back="/home">
                  {v}
                </Do>
              ))}
            </div>
          </details>
        )}
        <Link className="link" href="/hubs/new">
          + Create hub
        </Link>
        <h3>My hubs</h3>
        {joined.map((h) => (
          <Link key={h.slug} href={'/hubs/' + h.slug}>
            {h.name}
          </Link>
        ))}
        <Link className="link" href="/hubs">
          Explore hubs
        </Link>
        <form method="post" action="/api/auth">
          <Button name="action" value="sign-out" variant="outline">
            Sign out
          </Button>
        </form>
      </aside>
      <section className="stack max-md:row-start-1">
        <h1 className="text-3xl">
          {alerts
            ? 'Notifications'
            : saved
              ? 'Saved posts'
              : recommendations.length
                ? 'Suggested hubs'
                : 'Recent discussions'}
        </h1>
        {!(await viewer())?.verified && (
          <Link href="/verify">Verify your email before posting.</Link>
        )}
        {alerts ? (
          <>
            <nav className="flex gap-2 flex-wrap">
              {['', 'mentions', 'replies', 'events', 'jobs', 'moderation', 'system'].map((v) => (
                <Link key={v} className="chip" href={'/notifications?filter=' + v}>
                  {v || 'All'}
                </Link>
              ))}
            </nav>
            {rows.length ? (
              <Action op="read" back="/notifications">
                Mark all read
              </Action>
            ) : (
              <p>You’re all caught up.</p>
            )}
            {rows.map((r) => (
              <article className="panel" key={r.id}>
                {!r.read_at && '● '}
                {r.type}{' '}
                {r.payload.label && (
                  <Link
                    className="link"
                    href={
                      r.payload.event
                        ? '/events/' + r.payload.event
                        : r.payload.job
                          ? '/jobs/' + r.payload.job
                          : r.payload.conversation
                            ? '/messages/' + r.payload.conversation
                            : '/home'
                    }
                  >
                    {r.payload.label}
                  </Link>
                )}
                {r.pid && (
                  <Link className="link" href={path(r.slug, r.pid, r.title)}>
                    {r.title}
                  </Link>
                )}
              </article>
            ))}
          </>
        ) : recommendations.length ? (
          <>
            <p>Choose a community to start building your feed.</p>
            <div className="grid lg:grid-cols-2 gap-4">
              <Cards items={recommendations} />
            </div>
          </>
        ) : (
          <Feed saved={saved} sort={sort} back={saved ? '/saved' : '/home'} />
        )}
      </section>
      <nav className="md:hidden fixed bottom-0 inset-x-0 flex justify-around bg-surface p-4 border-t border-line text-sm">
        <Link href="/home">Home</Link>
        <Link href="/hubs">Hubs</Link>
        <Link href="/notifications">Notifications</Link>
        <Link href="/profile">Profile</Link>
      </nav>
    </div>
  )
}
