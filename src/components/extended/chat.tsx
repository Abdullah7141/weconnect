import { Form, FileInput, Do } from './forms'
import { Submit } from '../forms'
import { transaction } from '@/server/db'
export function Send({ to, back, files = false }: { to: string; back: string; files?: boolean }) {
  return (
    <Form op="send" id={to} back={back}>
      <label>
        Message
        <textarea name="body" maxLength={8000} required={!files} rows={3} />
      </label>
      {files && <FileInput />}
      <Submit>Send message</Submit>
    </Form>
  )
}
export async function Relationship({ id, back }: { id: string; back: string }) {
  const rows = await transaction(
    (q) =>
      q`select status,requester_id=auth.uid() mine from connections where requester_id=${id} or addressee_id=${id}`,
  )
  const blocked = rows.some((r) => r.status === 'blocked' && r.mine)
  const friend = rows.some((r) => r.status === 'accepted')
  const pending = rows.find((r) => r.status === 'pending')
  return (
    <div className="flex gap-2 flex-wrap items-center">
      {!blocked &&
        (friend ? (
          <span>Connected</span>
        ) : pending?.mine ? (
          <span>Request sent</span>
        ) : (
          <Do op="connect" id={id} value={pending ? 'accept' : 'request'} back={back}>
            {pending ? 'Accept connection' : 'Connect'}
          </Do>
        ))}
      <Do op="connect" id={id} value={blocked ? 'unblock' : 'block'} back={back}>
        {blocked ? 'Unblock' : 'Block'}
      </Do>
    </div>
  )
}
