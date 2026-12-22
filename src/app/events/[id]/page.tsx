import { listing, type Detail } from '@/server/listings'
import { transaction } from '@/server/db'
import { calendarTime } from '@/lib/extended'
import { Do } from '@/components/extended/forms'
import { Local } from '@/components/extended/local'
import { path } from '@/components/feed'
import Link from 'next/link'
import { Images } from '@/components/images'
export async function generateMetadata({ params }: Detail) {
  const e = await listing((await params).id, 'event')
  return { title: e.title, description: e.description.slice(0, 160) }
}
export default async function Page({ params }: Detail) {
  const { id } = await params,
    e = await listing(id, 'event'),
    back = '/events/' + id
  const people = await transaction(
    (q) =>
      q`select u.id,u.username,u.display_name from event_rsvps r join users u on u.id=r.user_id where event_id=${id} and status='going' and u.discoverable limit 24`,
  )
  const google = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    dates: calendarTime(e.starts_at) + '/' + calendarTime(e.ends_at),
    details: e.description.slice(0, 500),
  })
  const open = e.open
  return (
    <section className="wrap py-12 max-w-3xl stack">
      <Link className="link" href={'/hubs/' + e.slug + '?tab=Events'}>
        ← {e.name}
      </Link>
      <article className="panel stack">
        <h1 className="text-3xl">{e.title}</h1>
        <strong>
          <Local iso={new Date(e.starts_at).toISOString()} /> –{' '}
          <Local iso={new Date(e.ends_at).toISOString()} />
        </strong>
        <p>
          Shown in your local time · Host time zone {e.timezone} · {e.location_type}
        </p>
        <p>{e.description}</p>
        <p>
          {e.going} going {e.capacity && ' · ' + e.capacity + ' seats'}{' '}
          {e.registration_deadline && (
            <>
              {' '}
              · Register by <Local iso={new Date(e.registration_deadline).toISOString()} />
            </>
          )}
        </p>
        {e.address && <strong>{e.address}</strong>}
        {e.link && (
          <a href={e.link} rel="noreferrer" className="link">
            Join meeting ↗
          </a>
        )}
        {e.status && <strong>Your RSVP · {e.status.replace('_', ' ')}</strong>}
        {e.joined ? (
          <div className="flex gap-3 flex-wrap">
            {open ? (
              <>
                <Do op="rsvp" value="going" id={id} back={back}>
                  Going
                </Do>
                <Do op="rsvp" value="interested" id={id} back={back}>
                  Interested
                </Do>
              </>
            ) : (
              <span>Registration closed</span>
            )}
            {e.future && (
              <Do op="rsvp" value="not_going" id={id} back={back}>
                Not going
              </Do>
            )}
          </div>
        ) : (
          <Link href={'/hubs/' + e.slug} className="link">
            Join the hub to RSVP
          </Link>
        )}
        <div className="flex gap-4">
          <a href={'/api/calendar/' + id} className="link">
            Download ICS
          </a>
          <a
            href={'https://calendar.google.com/calendar/render?' + google}
            rel="noreferrer"
            className="link"
          >
            Google Calendar ↗
          </a>
        </div>
        {e.thread_id && (
          <Link className="link" href={path(e.slug, e.thread_id, e.title)}>
            Event discussion →
          </Link>
        )}
        {people.length > 0 && <h3>Public attendees</h3>}
        <div className="flex gap-4 flex-wrap">
          {people.map((p) => (
            <Link key={p.id} href={'/people/' + p.username}>
              <Images id={p.id} kind="profile" />
              {p.display_name}
            </Link>
          ))}
        </div>
      </article>
    </section>
  )
}
