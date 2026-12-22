import { transaction, member } from '@/server/db'
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
export default async function Page() {
  if (!(await member())) redirect('/sign-in')
  const [admin] = await transaction((q) => q`select wc.admin() allowed`)
  if (!admin.allowed) notFound()
  const [stats] = await transaction(
    (q) =>
      q`select (select count(*) from users) signups,(select count(*) from reports where status='open') reports,count(distinct user_id) filter(where created_at>now()-interval '1 day') dau,count(distinct user_id) filter(where created_at>now()-interval '7 days') wau from activity`,
  )
  const cohorts = await transaction(
    (q) =>
      q`select date_trunc('week',created_at)::date::text cohort,count(*) n,count(*) filter(where exists(select from activity a where a.user_id=u.id and a.created_at>=u.created_at+interval '7 days' and a.created_at<u.created_at+interval '14 days')) retained from users u where created_at<now()-interval '14 days' group by 1 order by 1 desc limit 12`,
  )
  const audit = await transaction(
    (q) =>
      q`select a.*,u.username from moderation_actions a left join users u on a.actor_id=u.id order by a.created_at desc limit 50`,
  )
  const hubs = await transaction(
    (q) => q`select name,slug,member_count from hubs order by member_count desc limit 10`,
  )
  const people = await transaction(
    (q) =>
      q`select username,banned_at,is_admin,verified_company from users join accounts on user_id=id order by users.created_at desc limit 50`,
  )
  return (
    <section className="wrap py-12 stack max-w-4xl">
      <h1 className="text-3xl">Admin console</h1>
      <Link className="link" href="/moderation">
        Reports queue →
      </Link>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {Object.entries(stats).map(([k, v]) => (
          <div className="panel" key={k}>
            <p>{k.toUpperCase()}</p>
            <h2>{String(v)}</h2>
          </div>
        ))}
      </div>
      <p>
        Active users are members with recorded activity. Cohorts show week-two activity after a full
        two weeks.
      </p>
      <article className="panel stack">
        <h3>Weekly cohorts</h3>
        {cohorts.map((c) => (
          <p key={c.cohort}>
            {c.cohort} · {c.retained} of {c.n} returned
          </p>
        ))}
        <h3>Top hubs</h3>
        {hubs.map((h) => (
          <Link key={h.slug} href={'/hubs/' + h.slug}>
            {h.name} · {h.member_count}
          </Link>
        ))}
        <h3>Recent users</h3>
        {people.map((p) => (
          <Link key={p.username} href={'/people/' + p.username}>
            @{p.username} ·{' '}
            {p.banned_at ? 'Banned' : p.is_admin ? 'Admin' : p.verified_company || 'Member'}
          </Link>
        ))}
      </article>
      <article className="panel stack">
        <h3>Moderation audit log</h3>
        {audit.map((a) => (
          <p key={a.id}>
            {a.action} · @{a.username} · {a.target_id} · {new Date(a.created_at).toISOString()}
          </p>
        ))}
      </article>
    </section>
  )
}
