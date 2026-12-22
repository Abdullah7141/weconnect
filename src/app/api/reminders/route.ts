import { site, configured } from '@/server/config'
import { createClient } from '@supabase/supabase-js'
export const maxDuration = 60
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || secret.length < 32 || request.headers.get('authorization') !== 'Bearer ' + secret)
    return new Response(null, { status: 401 })
  if (
    !configured ||
    !process.env.RESEND_API_KEY ||
    !process.env.REMINDER_FROM ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  )
    return new Response(null, { status: 503 })
  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await supabase.rpc('claim_wc_reminders')
  if (error) return new Response(null, { status: 503 })
  let sent = 0
  for (let i = 0; i < data.length; i += 5)
    await Promise.allSettled(
      data
        .slice(i, i + 5)
        .map(
          async (r: {
            task: string
            title: string
            address: string
            event: string
            starts: string
          }) => {
            const result = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
                'Content-Type': 'application/json',
                'Idempotency-Key': r.task,
              },
              signal: AbortSignal.timeout(5000),
              body: JSON.stringify({
                from: process.env.REMINDER_FROM,
                to: [r.address],
                subject: 'Your upcoming weconnect event',
                text:
                  r.title +
                  ' starts at ' +
                  new Date(r.starts).toUTCString() +
                  '\n' +
                  site.origin +
                  '/events/' +
                  r.event,
              }),
            })
            if (result.ok) {
              const { error } = await supabase
                .from('delivery_queue')
                .update({ sent_at: new Date().toISOString() })
                .eq('id', r.task)
              if (!error) sent++
            }
          },
        ),
    )
  return Response.json(
    { attempted: data.length, sent },
    { status: sent === data.length ? 200 : 503 },
  )
}
