import { transaction, member } from '@/server/db'
import { Do } from '@/components/extended/forms'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
export default async function Page() {
  if (!(await member())) redirect('/sign-in')
  const [me] = await transaction(
    (q) => q`select wc.admin() admin,exists(select from hubs where wc.staff(id)) staff`,
  )
  if (!me.admin && !me.staff) notFound()
  const rows = await transaction(
    (q) =>
      q`select r.*,i.*,h.name,count(*) over(partition by target_type,target_id) n from reports r cross join lateral wc.report_info(r.id) i left join hubs h on r.hub_id=h.id where r.status='open' order by severity desc,n desc,r.created_at limit 80`,
  )
  const jobs = await transaction(
    (q) => q`select id,title from jobs where status='flagged' and wc.staff(hub_id)`,
  )
  return (
    <section className="wrap max-w-3xl py-12 stack">
      <h1 className="text-3xl">Reports queue</h1>
      {me.admin && (
        <Link href="/admin" className="link">
          Admin console →
        </Link>
      )}
      {jobs.map((j) => (
        <Link key={j.id} className="panel link" href={'/jobs/' + j.id}>
          Flagged listing · {j.title}
        </Link>
      ))}
      {!rows.length && !jobs.length && <p>There are no open reports.</p>}
      {rows.map((r) => {
        const remove = (
          { post: 'remove_post', comment: 'remove_comment', job: 'close_job' } as Record<
            string,
            string
          >
        )[r.target_type]
        return (
          <article key={r.id} className="panel stack">
            <p>
              {r.name || 'Platform'} · {r.target_type} · {r.n} reports
            </p>
            <h3>{r.reason}</h3>
            <blockquote>{r.excerpt || 'Content unavailable'}</blockquote>
            <p>{r.details}</p>
            <div className="flex flex-wrap gap-2">
              <Do op="resolve" id={r.id} other={r.target_id} value="dismiss" back="/moderation">
                Dismiss
              </Do>
              {remove && (
                <Do op="resolve" id={r.id} other={r.target_id} value={remove} back="/moderation">
                  {remove.replace('_', ' ')}
                </Do>
              )}
              {r.subject &&
                r.hub_id &&
                ['warn', 'mute7', 'mute30', 'ban'].map((v) => (
                  <Do key={v} op="resolve" value={v} id={r.id} other={r.subject} back="/moderation">
                    {v === 'ban'
                      ? 'Ban from hub'
                      : v === 'warn'
                        ? 'Warn'
                        : v === 'mute7'
                          ? 'Mute 7 days'
                          : 'Mute 30 days'}
                  </Do>
                ))}
            </div>
            {me.admin && r.subject && (
              <details>
                <summary>Platform ban</summary>
                <Do
                  op="resolve"
                  value="platform_ban"
                  id={r.id}
                  other={r.subject}
                  back="/moderation"
                >
                  Confirm platform ban
                </Do>
              </details>
            )}
          </article>
        )
      })}
    </section>
  )
}
