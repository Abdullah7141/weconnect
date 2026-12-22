import { transaction } from '@/server/db'
import { act } from '@/server/actions'
import { Action, Fields } from './action'
import { slug } from '@/lib/community'
import { ArrowBigUp, ArrowBigDown, MessageSquare, Bookmark, Pin, Lock } from 'lucide-react'
import Link from 'next/link'
export function Votes({
  id,
  score,
  vote,
  back,
  kind = 'post',
  enabled,
}: {
  id: string
  score: number
  vote: number
  back: string
  kind?: string
  enabled: boolean
}) {
  return enabled ? (
    <form className="chip" action={act}>
      <Fields op="vote" id={id} back={back} />
      <input type="hidden" name="kind" value={kind} />
      <button aria-label="Upvote" aria-pressed={vote === 1} name="value" value="1">
        <ArrowBigUp fill={vote === 1 ? 'currentColor' : 'none'} />
      </button>
      {score}
      <button name="value" value="-1" aria-label="Downvote" aria-pressed={vote === -1}>
        <ArrowBigDown fill={vote === -1 ? 'currentColor' : 'none'} />
      </button>
    </form>
  ) : (
    <span className="chip">{score} votes</span>
  )
}
export function path(h: string, id: string, title: string) {
  return '/hubs/' + h + '/posts/' + id + '-' + (slug(title) || 'post')
}
export async function Feed({
  hub = '',
  back,
  sort = 'hot',
  saved = false,
}: {
  hub?: string
  back: string
  sort?: string
  saved?: boolean
}) {
  const rows = await transaction(
    (q) =>
      q`select p.*,h.slug,h.name,u.username,u.display_name,v.value,s.user_id is not null as saved,wc.thread(p.id,true) enabled,auth.uid() is not null logged from posts p join hubs h on h.id=p.hub_id left join users u on u.id=p.author_id left join votes v on v.post_id=p.id and v.user_id=auth.uid() left join saved_items s on s.target_id=p.id and s.user_id=auth.uid() where p.removed_at is null and case when ${saved} then s.user_id is not null when ${hub}='' then wc.member(h.id) else h.slug=${hub} end order by p.is_pinned desc,case ${sort}::text when 'new' then extract(epoch from p.created_at) when 'top' then p.score when 'controversial' then (wc.counts(p.id)->>'votes')::numeric/(abs(p.score)+1) else (p.score+p.comment_count+1)/power(2+extract(epoch from now()-p.created_at)/3600,1.4) end desc,p.created_at desc,p.id desc limit 25`,
  )
  return (
    <>
      <nav className="flex gap-2 flex-wrap">
        {['hot', 'new', 'top', 'controversial'].map((s) => (
          <Link
            className={'chip capitalize ' + (s === sort ? '!bg-primary !text-white' : '')}
            key={s}
            href={back + '?sort=' + s}
          >
            {s}
          </Link>
        ))}
      </nav>
      {!rows.length && (
        <p className="panel">No discussions here yet. Join a hub and start a conversation.</p>
      )}
      {rows.map((p) => {
        const link = path(p.slug, p.id, p.title)
        return (
          <article className="panel space-y-4" key={p.id}>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              {p.is_pinned && <Pin size={16} />}
              {p.is_locked && <Lock size={16} />}
              <Link href={'/hubs/' + p.slug} className="link">
                {p.name}
              </Link>{' '}
              · {p.username ? <Link href={'/people/' + p.username}>@{p.username}</Link> : 'Member'}{' '}
              · {p.type}
            </div>
            <Link className="block" href={link}>
              <h3 className="text-xl">{p.title}</h3>
              <p className="line-clamp-2 mt-2">{p.body.replace(/[*_`]/g, '')}</p>
            </Link>
            <div className="flex items-center gap-3 flex-wrap">
              <Votes enabled={p.enabled} id={p.id} score={p.score} vote={p.value} back={back} />
              <Link className="chip" href={link}>
                <MessageSquare size={16} />
                {p.comment_count} replies
              </Link>
              {p.logged && (
                <Action op="save" id={p.id} back={back}>
                  <Bookmark size={15} fill={p.saved ? 'currentColor' : 'none'} />
                  {p.saved ? 'Saved' : 'Save'}
                </Action>
              )}
            </div>
          </article>
        )
      })}
    </>
  )
}
