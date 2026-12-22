import { viewer, authClient } from '@/server/supabase'
import { configured } from '@/server/config'
import { z } from 'zod'
export async function GET(request: Request) {
  const user = await viewer()
  if (!configured || !user) return new Response(null, { status: 401 })
  const post = z.uuid().safeParse(new URL(request.url).searchParams.get('post')).data
  const client = await authClient()
  const {
    data: { session },
  } = await client.auth.getSession()
  if (!session) return new Response(null, { status: 401 })
  await client.realtime.setAuth(session.access_token)
  const channel = client.channel('member-' + crypto.randomUUID())
  const encoder = new TextEncoder()
  let stop = () => {}
  const stream = new ReadableStream({
    start(controller) {
      let done = false
      function send() {
        if (!done) controller.enqueue(encoder.encode('data: refresh\n\n'))
      }
      const timer = setTimeout(() => stop(), 45000)
      stop = () => {
        if (done) return
        done = true
        clearTimeout(timer)
        void client.removeChannel(channel).finally(() => client.realtime.disconnect())
        try {
          controller.close()
        } catch {}
      }
      request.signal.addEventListener('abort', stop, { once: true })
      channel.on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: 'user_id=eq.' + user.id,
        },
        send,
      )
      channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, send)
      if (post)
        channel.on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'comments', filter: 'post_id=eq.' + post },
          send,
        )
      channel.subscribe()
      controller.enqueue(encoder.encode('retry: 2500\n\n'))
    },
    cancel() {
      stop()
    },
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-store',
      'X-Accel-Buffering': 'no',
    },
  })
}
