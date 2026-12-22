import { member, transaction } from '@/server/db'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { z } from 'zod'
import { Do } from '@/components/extended/forms'
import { Send } from '@/components/extended/chat'
export const metadata = { title: 'Messages' }
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ to?: string; folder?: string }>
}) {
  if (!(await member())) redirect('/sign-in')
  const { to, folder } = await searchParams
  const target = z.uuid().safeParse(to).data
  const rows = await transaction(
    (q) =>
      q`select c.*,c.recipient=auth.uid() incoming,u.display_name,m.body,m.created_at latest,m.sender_id<>auth.uid() and (p.last_read_at is null or m.created_at>p.last_read_at) unread from conversations c join conversation_participants p on p.conversation_id=c.id and p.user_id=auth.uid() left join users u on u.id=case when c.initiator=auth.uid() then c.recipient else c.initiator end left join lateral(select * from messages where conversation_id=c.id order by created_at desc limit 1)m on true order by latest desc limit 80`,
  )
  const [pref] = await transaction(
    (q) =>
      q`select visibility_settings->>'receipts'='true' enabled from user_settings where user_id=auth.uid()`,
  )
  const requests = await transaction(
    (q) =>
      q`select c.requester_id,u.display_name from connections c left join users u on c.requester_id=u.id where c.addressee_id=auth.uid() and c.status='pending'`,
  )
  const [person] = target
    ? await transaction(
        (q) => q`select display_name from users where id=${target} and id<>auth.uid()`,
      )
    : []
  const filtered = rows.filter(
    (r) => Boolean(!r.accepted_at && r.incoming) === (folder === 'requests'),
  )
  return (
    <section className="wrap max-w-3xl stack py-10">
      <h1 className="text-3xl">Messages</h1>
      {target && person && (
        <article className="panel stack">
          <h3>To {person.display_name}</h3>
          <p>If you don’t share a hub or a connection, your first message goes to Requests.</p>
          <Send to={target} back={'/messages?to=' + target} />
        </article>
      )}
      <nav className="flex gap-5">
        <Link href="/messages" className="link">
          Inbox
        </Link>
        <Link href="/messages?folder=requests" className="link">
          Requests ({rows.filter((r) => !r.accepted_at && r.incoming).length + requests.length})
        </Link>
      </nav>
      {folder === 'requests' &&
        requests.map((r) => (
          <div key={r.requester_id} className="panel flex gap-3 items-center">
            {r.display_name || 'Member'}{' '}
            <Do op="connect" id={r.requester_id} value="accept" back="/messages?folder=requests">
              Accept connection
            </Do>
          </div>
        ))}
      {filtered.map((c) => (
        <Link key={c.id} href={'/messages/' + c.id} className="panel">
          <strong>
            {c.unread ? '● ' : ''}
            {c.display_name || 'Member'}
          </strong>
          {!c.accepted_at && ' · Pending'}
          <p className="truncate">{c.body || 'PDF attachment'}</p>
        </Link>
      ))}
      {!filtered.length && (
        <p>
          No conversations here yet.{' '}
          <Link className="link" href="/search?tab=Members">
            Find a member
          </Link>
        </p>
      )}
      <Do op="receipts" value={pref.enabled ? 'off' : 'on'} back="/messages">
        {pref.enabled ? 'Turn off read receipts' : 'Turn on read receipts'}
      </Do>
    </section>
  )
}
