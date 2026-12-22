import { Report } from '@/components/extended/forms'
import { Images } from '@/components/images'
import { transaction } from '@/server/db'
import { viewer } from '@/server/supabase'
import { act } from '@/server/actions'
import { Action, Fields } from '@/components/action'
import { Markdown } from '@/components/markdown'
import { Composer, Submit } from '@/components/forms'
import { Votes } from '@/components/feed'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
type Props = { params: Promise<{ slug: string; post: string }> }
export default async function Thread({ params }: Props) {
  const { slug, post } = await params,
    id = z.uuid().safeParse(post.slice(0, 36)).data ?? notFound()
  const back = '/hubs/' + slug + '/posts/' + post
  const user = await viewer()
  const [p] = await transaction(
    (q) =>
      q`select p.*,u.username,wc.counts(p.id) counts,wc.thread(p.id,true) enabled,wc.staff(hub_id) staff,v.value,exists(select from poll_votes where post_id=p.id) voted,coalesce(l.deadline<=now(),false) expired,p.created_at>=now()-interval '15 minutes' editable from posts p join hubs h on p.hub_id=h.id left join users u on u.id=p.author_id left join votes v on v.post_id=p.id and v.user_id=auth.uid() left join polls l on l.post_id=p.id where p.id=${id} and h.slug=${slug} and p.removed_at is null`,
  )
  if (!p) notFound()
  const mine = user?.id === p.author_id
  const comments = await transaction(
    (q) =>
      q`select c.*,u.username,v.value from comments c left join users u on u.id=c.author_id left join votes v on v.comment_id=c.id and v.user_id=auth.uid() where c.post_id=${id} and c.removed_at is null order by c.created_at,c.id limit 150`,
  )
  const options =
    p.type === 'poll'
      ? await transaction(
          (q) => q`select * from poll_options where post_id=${id} order by position`,
        )
      : []
  const history = p.staff
    ? await transaction(
        (q) =>
          q`select snapshot from post_versions where post_id=${id} order by created_at desc limit 25`,
      )
    : []
  function reply(other?: string) {
    return (
      <form action={act} className="stack">
        <Fields op="comment" id={id} other={other} back={back} />
        <label>
          Your reply
          <textarea
            required
            name="body"
            maxLength={8000}
            placeholder="Mention a member with @username"
          />
        </label>
        <Submit>Post reply</Submit>
      </form>
    )
  }
  function thread(parent: string | null): React.ReactNode {
    return comments
      .filter((c) => c.parent_id === parent)
      .map((c) => (
        <div className="ps-3 border-s-2 border-line space-y-3 mt-4" key={c.id}>
          <strong>@{c.username || 'member'}</strong>
          {p.accepted_answer_id === c.id && <span className="chip">Accepted answer</span>}
          <Markdown body={c.body} />
          {user && <Report kind="comment" id={c.id} back={back} />}
          <div className="flex gap-2 flex-wrap">
            <Votes
              kind="comment"
              enabled={p.enabled}
              id={c.id}
              vote={c.value}
              score={c.score}
              back={back}
            />
            {mine && p.type === 'question' && p.enabled && (
              <Action op="answer" id={id} other={c.id} back={back}>
                Accept answer
              </Action>
            )}
          </div>
          {p.enabled && c.depth < 3 && (
            <details>
              <summary>Reply</summary>
              {reply(c.id)}
            </details>
          )}
          {thread(c.id)}
        </div>
      ))
  }
  return (
    <div className="wrap max-w-3xl py-10 stack">
      <Link className="link" href={'/hubs/' + slug}>
        ← Back to hub
      </Link>
      <article className="panel stack">
        <p>
          {p.type} · @{p.username || 'member'} {p.is_locked && ' · Locked'}
        </p>
        <h1 className="text-3xl">{p.title}</h1>
        <Markdown body={p.body} />
        {user && <Report kind="post" id={id} back={back} />}
        <Images kind="post" id={id} />
        {p.link_url?.startsWith('https://') && (
          <a href={p.link_url} rel="noreferrer ugc" className="panel link">
            {new URL(p.link_url).hostname}
            <p>{p.link_url}</p>
          </a>
        )}
        {options.map((o) => (
          <div key={o.id} className="flex items-center gap-2">
            {p.enabled && !p.voted && !p.expired ? (
              <Action op="poll" id={id} other={o.id} back={back}>
                {o.label}
              </Action>
            ) : (
              o.label
            )}{' '}
            · {p.counts.poll[o.id]} votes
          </div>
        ))}
        <p>{p.tags.join(' · ')}</p>
        <div className="flex gap-2 flex-wrap">
          <Votes enabled={p.enabled} id={id} vote={p.value} score={p.score} back={back} />
          {p.enabled &&
            ['helpful', 'insightful', 'congrats'].map((r) => (
              <Action op="react" value={r} key={r} id={id} back={back}>
                {r} {p.counts.reactions?.[r] || 0}
              </Action>
            ))}
          {user && (
            <Action op="save" id={id} back={back}>
              Toggle bookmark
            </Action>
          )}
        </div>
        {mine && p.editable && p.enabled && (
          <details>
            <summary>Edit post</summary>
            <Composer
              id={id}
              back={back}
              p={{
                id,
                title: p.title,
                type: p.type,
                body: p.body,
                link: p.link_url || '',
                tags: p.tags.join(','),
              }}
            />
          </details>
        )}
        {p.staff && (
          <div className="flex flex-wrap gap-2">
            {[p.is_pinned ? 'unpin' : 'pin', p.is_locked ? 'unlock' : 'lock'].map((v) => (
              <Action key={v} op="moderate" value={v} id={p.hub_id} other={id} back={back}>
                {v}
              </Action>
            ))}
            <details>
              <summary>Edit history ({history.length})</summary>
              {history.map((v, i) => (
                <p key={i}>
                  {v.snapshot.title} · {v.snapshot.body}
                </p>
              ))}
            </details>
          </div>
        )}
      </article>
      <section className="panel stack">
        <h2>Replies ({p.comment_count})</h2>
        {p.enabled ? (
          reply()
        ) : (
          <p>{p.is_locked ? 'This discussion is locked.' : 'Join the hub to reply.'}</p>
        )}
        {thread(null)}
      </section>
    </div>
  )
}
