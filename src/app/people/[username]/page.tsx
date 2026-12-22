import { Viewed } from '@/components/extended/local'
import { Report } from '@/components/extended/forms'
import { Relationship } from '@/components/extended/chat'
import { Images } from '@/components/images'
import { transaction } from '@/server/db'
import { notFound } from 'next/navigation'
import { viewer } from '@/server/supabase'
import { Action } from '@/components/action'
import Link from 'next/link'
import { cache } from 'react'
type Props = { params: Promise<{ username: string }> }
const load = cache(async (name: string) =>
  transaction(async (q) => {
    const [p] =
      await q`select u.*,c.* from users u cross join lateral wc.contact(u.id)c where username=${name}`
    if (!p) return null
    const skills =
      await q`select id,name,(select count(*) from endorsements e where e.skill_id=s.id and e.endorsee_id=${p.id}) n from skills s join user_skills on id=skill_id where user_id=${p.id}`
    const joined =
      await q`select name,slug from hubs join hub_members on hub_id=id where user_id=${p.id} and status='active' and wc.visible(id)`
    return { p, skills, joined }
  }),
)
export async function generateMetadata({ params }: Props) {
  const row = await load((await params).username)
  return {
    title: row?.p.display_name,
    description: row?.p.headline,
    robots: { index: !!row?.p.discoverable },
  }
}
export default async function Person({ params }: Props) {
  const { username } = await params
  const { p, skills, joined } = (await load(username)) ?? notFound()
  const u = await viewer(),
    own = u?.id === p.id
  const pct =
    [
      p.headline,
      p.role_title,
      p.industry,
      p.bio,
      p.company,
      p.location,
      p.portfolio_links[0],
      skills.length,
    ].filter(Boolean).length * 12.5
  return (
    <section className="wrap max-w-3xl py-12 stack">
      <article className="panel stack">
        <Images kind="profile" id={p.id} />
        {own && <small>Member ID · {p.id}</small>}
        <h1 className="text-3xl">{p.display_name}</h1>
        <p>
          @{username} {p.open_to_work && <span className="chip">Open to work</span>}
        </p>
        <h3>{p.headline}</h3>
        {u && !own && (
          <>
            <Viewed id={p.id} />
            <Link className="link" href={'/messages?to=' + p.id}>
              Message member
            </Link>
            <Relationship id={p.id} back={'/people/' + username} />
            <Report kind="profile" id={p.id} back={'/people/' + username} />
          </>
        )}
        <p>
          {[
            p.role_title,
            p.company,
            p.industry,
            p.location,
            p.years_experience ? p.years_experience + ' years' : null,
            p.email,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p>{p.bio}</p>
        {p.portfolio_links
          .filter((v: string) => v.startsWith('https://'))
          .map((v: string) => (
            <a className="link" key={v} href={v} rel="noreferrer">
              {v}
            </a>
          ))}
        {own && (
          <>
            <label>
              Profile completeness · {Math.round(pct)}%<progress value={pct} max={100} />
            </label>
            <Link href="/profile" className="link">
              Edit profile
            </Link>
          </>
        )}
        <h3>Skills</h3>
        <div className="flex gap-2 flex-wrap">
          {skills.map((s) =>
            own || !u ? (
              <span className="chip" key={s.id}>
                {s.name} · {s.n}
              </span>
            ) : (
              <Action key={s.id} op="endorse" id={p.id} other={s.id} back={'/people/' + username}>
                Endorse {s.name} · {s.n}
              </Action>
            ),
          )}
        </div>
        <h3>Hubs</h3>
        {joined.map((h) => (
          <Link key={h.slug} href={'/hubs/' + h.slug} className="link">
            {h.name}
          </Link>
        ))}
      </article>
    </section>
  )
}
