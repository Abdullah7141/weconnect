import Link from 'next/link'
import { CalendarDays, Briefcase, BookOpen } from 'lucide-react'
import { transaction } from '@/server/db'
import { configured, demo } from '@/server/config'
import { CreateListing, Do } from './forms'
import { Local } from './local'
export function pay(j: { pay_min?: number; pay_max?: number; currency: string }) {
  return j.pay_min != null || j.pay_max != null
    ? j.currency + ' ' + (j.pay_min ?? '0') + ' – ' + (j.pay_max ?? 'upwards')
    : ''
}
export async function Board({
  tab,
  hub = '',
  slug = '',
}: {
  tab: string
  hub?: string
  slug?: string
}) {
  if (!configured && !demo)
    return <p>Connect Supabase or start the local demo to browse listings.</p>
  const back = '/hubs/' + slug + '?tab=' + tab
  const event = tab === 'Events',
    job = tab === 'Jobs'
  const [access] = await transaction(
    (q) =>
      q`select wc.contribute(${hub || null}) joined,wc.employer() employer,wc.staff(${hub || null}) staff`,
  )
  const rows = await transaction((q) =>
    event
      ? q`select e.*,h.name,wc.attendees(e.id) going from events e join hubs h on h.id=e.hub_id where (${hub}='' or e.hub_id=${hub || null}) and ends_at>now() order by starts_at,e.id limit 40`
      : job
        ? q`select j.*,h.name from jobs j join hubs h on h.id=j.hub_id where (${hub}='' or j.hub_id=${hub || null}) and ((j.status='active' and expires_at>now()) or j.posted_by=auth.uid() or wc.staff(hub_id)) order by j.created_at desc,j.id limit 40`
        : q`select r.*,f.download_id from resources r left join files f on f.path=r.file_path where r.hub_id=${hub} order by vote_score desc,r.created_at desc limit 40`,
  )
  const Icon = event ? CalendarDays : job ? Briefcase : BookOpen
  return (
    <>
      {hub && access.joined && (!job || access.employer) ? (
        <CreateListing tab={tab} back={back} id={hub} />
      ) : hub && job && access.joined ? (
        <p>
          Only verified employers can post jobs.{' '}
          {demo && (
            <Link href="/home" className="link">
              Choose Employer under Demo role on Home.
            </Link>
          )}
        </p>
      ) : null}
      {!rows.length && (
        <p className="panel">
          No {tab.toLowerCase()} here yet.{' '}
          {hub ? 'Check back soon.' : 'Explore a hub to add a listing.'}
        </p>
      )}
      {rows.map((r) => (
        <article className="panel stack" key={r.id}>
          <div className="flex items-center gap-3 text-sm text-muted">
            <Icon className="text-[var(--accent)]" size={20} />
            {r.name || 'Resource'} {r.status && ' · ' + r.status}
          </div>
          <h3>
            {event || job ? (
              <Link className="hover:underline" href={(event ? '/events/' : '/jobs/') + r.id}>
                {r.title}
              </Link>
            ) : (
              <a
                className="link"
                href={r.url || '/api/files/' + r.download_id}
                rel="noopener noreferrer ugc"
              >
                {r.title} ↗
              </a>
            )}
          </h3>
          {event ? (
            <p>
              <Local iso={new Date(r.starts_at).toISOString()} /> · {r.location_type} · {r.going}{' '}
              going
            </p>
          ) : job ? (
            <p>
              {r.company_name}
              {r.company_verified ? ' ✓' : ''} · {r.job_type} · {r.location} · {r.remote_policy}{' '}
              {pay(r as Parameters<typeof pay>[0])}
            </p>
          ) : null}
          <p className="line-clamp-3">{r.description}</p>
          {!event && !job && (
            <div className="flex gap-2">
              {access.joined && r.status === 'approved' ? (
                <Do op="rank" id={r.id} back={back}>
                  ↑ {r.vote_score} votes
                </Do>
              ) : (
                <span>{r.vote_score} votes</span>
              )}
              {access.staff &&
                r.status === 'pending' &&
                ['approve', 'reject'].map((v) => (
                  <Do key={v} op="review" value={v + '_resource'} id={hub} other={r.id} back={back}>
                    {v}
                  </Do>
                ))}
            </div>
          )}
        </article>
      ))}
    </>
  )
}
