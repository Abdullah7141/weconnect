import { listing, type Detail } from '@/server/listings'
import { transaction } from '@/server/db'
import { notFound } from 'next/navigation'
import { Form, Select } from '@/components/extended/forms'
import { Submit } from '@/components/forms'
import { stages } from '@/lib/extended'
import Link from 'next/link'
export default async function Page({ params }: Detail) {
  const { id } = await params,
    j = await listing(id, 'job')
  if (!j.hiring) notFound()
  const rows = await transaction(
    (q) =>
      q`select a.*,f.download_id,u.display_name,u.username,u.open_to_work from job_applications a join files f on f.path=a.resume_path left join users u on u.id=a.applicant_id where job_id=${id} order by a.created_at desc limit 100`,
  )
  return (
    <section className="wrap py-10 stack">
      <Link href={'/jobs/' + id} className="link">
        ← {j.title}
      </Link>
      <h1 className="text-3xl">Applicants</h1>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stages.map((stage) => {
          const group = rows.filter((r) => r.stage === stage)
          return (
            <section key={stage} className="rounded-xl bg-[var(--soft)] p-3 space-y-4">
              <h3 className="capitalize">
                {stage} · {group.length}
              </h3>
              {group.map((r) => (
                <article key={r.id} className="panel stack !p-4">
                  {r.username ? (
                    <Link href={'/people/' + r.username} className="link">
                      {r.display_name}
                    </Link>
                  ) : (
                    <strong>Applicant {r.id.slice(0, 6)}</strong>
                  )}
                  <p>{r.cover_note}</p>
                  <a className="link" href={'/api/files/' + r.download_id}>
                    Download résumé
                  </a>
                  {r.open_to_work && (
                    <Link className="link" href={'/messages?to=' + r.applicant_id}>
                      Message candidate
                    </Link>
                  )}
                  <Form op="stage" id={r.id} back={'/jobs/' + id + '/applicants'}>
                    <Select name="value" label="Stage" values={stages} current={stage} />
                    <Submit>Update stage</Submit>
                  </Form>
                </article>
              ))}
            </section>
          )
        })}
      </div>
    </section>
  )
}
