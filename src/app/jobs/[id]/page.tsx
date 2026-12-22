import { listing, type Detail } from '@/server/listings'
import Link from 'next/link'
import { Form, FileInput, Report, Do } from '@/components/extended/forms'
import { Submit } from '@/components/forms'
import { pay } from '@/components/extended/board'
import { viewer } from '@/server/supabase'
export async function generateMetadata({ params }: Detail) {
  const j = await listing((await params).id, 'job')
  return { title: j.title, description: j.description.slice(0, 160) }
}
export default async function Page({ params }: Detail) {
  const { id } = await params,
    j = await listing(id, 'job'),
    back = '/jobs/' + id,
    user = await viewer()
  return (
    <section className="wrap py-12 max-w-3xl stack">
      <Link className="link" href={'/hubs/' + j.slug + '?tab=Jobs'}>
        ← {j.name}
      </Link>
      <article className="panel stack">
        <p>
          {j.company_name} {j.company_verified && '· Verified company ✓'} · {j.status}
        </p>
        <h1 className="text-3xl">{j.title}</h1>
        <strong>
          {j.job_type} · {j.location} · {j.remote_policy}
        </strong>
        <span>{pay(j as Parameters<typeof pay>[0])}</span>
        <p>{j.description}</p>
        <h3>Requirements</h3>
        <p>{j.requirements}</p>
        <p>Expires {new Date(j.expires_at).toISOString().slice(0, 10)} UTC</p>
        {j.hiring ? (
          <Link className="link" href={back + '/applicants'}>
            View applicants →
          </Link>
        ) : j.stage ? (
          <strong>Application status · {j.stage}</strong>
        ) : (
          j.status === 'active' &&
          j.future &&
          (!j.joined ? (
            <Link className="link" href={'/hubs/' + j.slug}>
              Join the hub to apply
            </Link>
          ) : j.external_url ? (
            <a href={j.external_url} rel="noopener noreferrer" className="link">
              Apply on company site ↗
            </a>
          ) : (
            <Form op="apply" id={id} back={back}>
              <FileInput resume />
              <label>
                Cover note
                <textarea name="note" maxLength={2000} />
              </label>
              <Submit>Submit application</Submit>
            </Form>
          ))
        )}
        {j.job_type === 'freelance' && user && user.id !== j.posted_by && (
          <Link href={'/messages?to=' + j.posted_by} className="link">
            Hire this member
          </Link>
        )}
        {user && <Report id={id} kind="job" back={back} />}
      </article>
      {j.staff && j.status === 'flagged' && (
        <div className="flex gap-2">
          {['approve_job', 'close_job'].map((v) => (
            <Do op="review" key={v} id={j.hub_id} other={id} value={v} back={back}>
              {v.replace('_', ' ')}
            </Do>
          ))}
        </div>
      )}
    </section>
  )
}
