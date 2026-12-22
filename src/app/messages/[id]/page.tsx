import { transaction, member } from '@/server/db'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import Link from 'next/link'
import { Do, Report } from '@/components/extended/forms'
import { Send, Relationship } from '@/components/extended/chat'
import { Local } from '@/components/extended/local'
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!(await member())) redirect('/sign-in')
  const id = z.uuid().safeParse((await params).id).data ?? notFound(),
    back = '/messages/' + id
  const [c] = await transaction(
    (q) =>
      q`select c.*,c.recipient=auth.uid() incoming,case when c.recipient=auth.uid() then c.initiator else c.recipient end peer,wc.receipt(c.id) seen from conversations c where c.id=${id}`,
  )
  if (!c) notFound()
  const [u] = await transaction(
    (q) => q`select display_name,username from users where id=${c.peer}`,
  )
  const rows = await transaction(
    (q) =>
      q`select m.id,m.body,m.created_at,m.sender_id=auth.uid() mine,f.download_id from messages m left join files f on m.attachment_path=f.path where m.conversation_id=${id} order by m.created_at desc,m.id desc limit 80`,
  )
  return (
    <section className="wrap py-10 stack max-w-3xl">
      <Link className="link" href="/messages">
        ← Inbox
      </Link>
      <h1 className="text-3xl">{u?.display_name || 'Member'}</h1>
      <Relationship id={c.peer} back={back} />
      {rows.reverse().map((m) => (
        <article
          key={m.id}
          className={'panel stack w-[90%] ' + (m.mine ? 'ms-auto !bg-[var(--soft)]' : '')}
        >
          <small>
            {m.mine ? 'You' : u?.display_name || 'Member'} ·{' '}
            <Local iso={new Date(m.created_at).toISOString()} />{' '}
            {m.mine && c.seen && m.created_at <= c.seen && ' · Read'}
          </small>
          <p>{m.body}</p>
          {m.download_id && (
            <a href={'/api/files/' + m.download_id} className="link">
              Download PDF
            </a>
          )}
          {!m.mine && <Report id={m.id} kind="message" back={back} />}
        </article>
      ))}
      <Do op="readChat" id={id} back={back}>
        Mark as read
      </Do>
      {c.accepted_at ? (
        <Send to={c.peer} back={back} files />
      ) : c.incoming ? (
        <Do op="connect" id={c.peer} back={back} value="accept_chat">
          Accept message request
        </Do>
      ) : (
        <p>Waiting for the recipient to accept.</p>
      )}
    </section>
  )
}
