import { cache } from 'react'
import { transaction } from './db'
import { z } from 'zod'
import { notFound } from 'next/navigation'
export const listing = cache(async (id: string, kind: 'event' | 'job') => {
  if (!z.uuid().safeParse(id).success) notFound()
  const [r] = await transaction((q) =>
    kind === 'event'
      ? q`select e.*,coalesce(e.registration_deadline,e.starts_at)>now() open,e.starts_at>now() future,h.name,h.slug,wc.contribute(hub_id) joined,wc.attendees(e.id) going,(select status from event_rsvps where event_id=e.id and user_id=auth.uid()) status,(select online_url from event_access where event_id=e.id) link,(select address from event_access where event_id=e.id) address from events e join hubs h on h.id=e.hub_id where e.id=${id}`
      : q`select j.*,j.expires_at>now() future,h.name,h.slug,wc.contribute(hub_id) joined,wc.hiring(j.id) hiring,wc.staff(hub_id) staff,(select stage from job_applications where job_id=j.id and applicant_id=auth.uid()) stage from jobs j join hubs h on h.id=j.hub_id where j.id=${id}`,
  )
  return r ?? notFound()
})
export type Detail = { params: Promise<{ id: string }> }
