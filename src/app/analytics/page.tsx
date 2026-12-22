import { transaction, member } from '@/server/db'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
function Stats({ values }: { values: Record<string, string | number> }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
      {Object.entries(values).map(([label, n]) => (
        <div key={label} className="panel">
          <p className="capitalize">{label.replaceAll('_', ' ')}</p>
          <strong className="text-3xl">{n}</strong>
        </div>
      ))}
    </div>
  )
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ hub?: string; days?: string }>
}) {
  if (!(await member())) redirect('/sign-in')
  const { hub, days } = await searchParams,
    n = days === '7' ? 7 : days === '90' ? 90 : 30
  const owned = await transaction(
    (q) => q`select id,slug,name from hubs where wc.staff(id,true) order by name limit 100`,
  )
  const h = owned.find((v) => v.slug === hub)
  if (hub && !h) notFound()
  const [stats] = await transaction((q) =>
    h
      ? q`select wc.hub_metrics(${h.id},${n}) data`
      : q`select jsonb_build_object('profile views',wc.views(${n}),'posts',count(*),'score',coalesce(sum(score),0),'replies',coalesce(sum(comment_count),0)) data from posts where author_id=auth.uid() and created_at>=now()-make_interval(days=>${n}) and removed_at is null`,
  )
  const trend = h
    ? await transaction(
        (q) =>
          q`select to_char(day,'Mon DD') label,joins,contributors,posts from wc.growth(${h.id},${n})`,
      )
    : []
  const top = await transaction((q) =>
    h
      ? q`select u.display_name label,count(*) n from posts p join users u on p.author_id=u.id where hub_id=${h.id} and p.removed_at is null and p.created_at>=now()-make_interval(days=>${n}) group by u.id,u.display_name order by n desc limit 5`
      : q`select h.name label,count(*) n from activity a join hubs h on h.id=a.hub_id where a.user_id=auth.uid() and a.created_at>=now()-make_interval(days=>${n}) group by h.name order by n desc limit 5`,
  )
  const posts = await transaction(
    (q) =>
      q`select title,score from posts where (case when ${!!h} then hub_id=${h?.id || null} else author_id=auth.uid() end) and removed_at is null and created_at>=now()-make_interval(days=>${n}) order by score desc limit 5`,
  )
  return (
    <section className="wrap max-w-5xl py-12 stack">
      <h1 className="text-3xl">{h?.name || 'Personal'} analytics</h1>
      <nav className="flex gap-3 flex-wrap">
        <Link href="/analytics" className="link">
          My profile
        </Link>
        {owned.map((r) => (
          <Link className="link" key={r.id} href={'/analytics?hub=' + r.slug}>
            {r.name}
          </Link>
        ))}
      </nav>
      <div className="flex gap-3">
        {[7, 30, 90].map((d) => (
          <Link
            className={'chip ' + (n === d ? '!bg-primary !text-white' : '')}
            key={d}
            href={'/analytics?days=' + d + (h ? '&hub=' + hub : '')}
          >
            {d} days
          </Link>
        ))}
      </div>
      <Stats values={stats.data} />
      {h && (
        <article className="panel stack">
          <p>Going counts RSVPs. Active counts unique contributors.</p>
          {['joins', 'contributors', 'posts'].map((k) => {
            const max = Math.max(1, ...trend.map((d) => Number(d[k])))
            return (
              <div key={k}>
                <h3 className="capitalize">{k}</h3>
                <div className="flex items-end gap-0.5 h-24">
                  {trend.map((d) => (
                    <div
                      className="bg-primary flex-1 rounded-t"
                      key={d.label}
                      role="img"
                      aria-label={d.label + ' · ' + d[k]}
                      title={d.label + ' · ' + d[k]}
                      style={{
                        height: (d[k] * 95) / max + 2 + '%',
                        opacity: Number(d[k]) ? 1 : 0.2,
                      }}
                    />
                  ))}
                </div>
                <small>
                  {trend[0]?.label} – {trend.at(-1)?.label}
                </small>
              </div>
            )
          })}
        </article>
      )}
      <article className="panel stack">
        <h3>{h ? 'Top contributors' : 'Most active hubs'}</h3>
        {top.map((r) => (
          <p key={r.label}>
            {r.label} · {r.n}
          </p>
        ))}
        <h3>Top posts</h3>
        {posts.map((r, i) => (
          <p key={i}>
            {r.title} · {r.score} points
          </p>
        ))}
      </article>
    </section>
  )
}
