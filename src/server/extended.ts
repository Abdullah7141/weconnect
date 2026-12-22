'use server'
import { z } from 'zod'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { viewer } from './supabase'
import { demo, site } from './config'
import { transaction } from './db'
import { commands, eventInput, jobInput, stages, resourceInput, reportInput } from '@/lib/extended'
import { documentUpload } from './media'
export async function run(form: FormData) {
  if ((await headers()).get('origin') !== site.origin) throw Error('Origin')
  const user = await viewer()
  if (!user) redirect('/sign-in')
  const raw = Object.fromEntries(form)
  const op = commands.parse(raw.op)
  if (!user.verified && op !== 'report') redirect('/verify')
  const path =
    typeof raw.back === 'string' && /^\/(?!\/)[a-zA-Z0-9/_-]*(\?[a-zA-Z0-9=&_-]+)?$/.test(raw.back)
      ? raw.back
      : '/home'
  let next = path
  try {
    if (op === 'demoRole' && demo) {
      const db = await (await import('./demo')).localDB()
      const role = z.enum(['employer', 'admin', 'member']).parse(raw.value)
      await db.query(
        "update accounts set is_admin=$2,verified_at=case when $3 then now() end,verified_company='Studio North',verified_domain='example.test' where user_id=$1",
        [user.id, role === 'admin', role === 'employer'],
      )
    } else
      await transaction(async (q) => {
        const id = () => z.uuid().parse(raw.id),
          other = () => z.uuid().parse(raw.other)
        const value = raw.value
        async function file(purpose: string) {
          const f = raw.file
          if (!(f instanceof File) || !f.size) return null
          const path = await documentUpload(f, purpose, user!.id)
          await q`insert into files(path,purpose,bytes,mime) values(${path},${purpose},${f.size},'application/pdf')`
          return path
        }
        if (['event', 'job', 'resource', 'apply'].includes(op))
          await q`select wc.throttle('listing')`
        switch (op) {
          case 'event': {
            const e = eventInput.parse(raw)
            const [when] =
              await q`select ${e.start}::timestamp at time zone ${e.timezone} as start_time,nullif(${e.deadline},'')::timestamp at time zone ${e.timezone} as deadline`
            if (new Date(when.start_time).getTime() <= Date.now()) throw Error('Past')
            const [p] =
              await q`insert into posts(hub_id,title,body,type) values(${id()},${e.title},${e.description},'discussion') returning id`
            const [r] =
              await q`insert into events(hub_id,title,description,starts_at,ends_at,timezone,location_type,location_text,capacity,registration_deadline,thread_id) values(${id()},${e.title},${e.description},${when.start_time},${when.start_time}::timestamptz+make_interval(mins=>${e.duration}),${e.timezone},${e.location},${e.location},${e.capacity || null},${when.deadline},${p.id}) returning id`
            await q`insert into event_access(event_id,address,online_url) values(${r.id},${e.address || null},${e.link || null})`
            next = '/events/' + r.id
            break
          }
          case 'rsvp':
            await q`select wc.rsvp(${id()},${z.enum(['going', 'interested', 'not_going']).parse(value)})`
            break
          case 'job': {
            const j = jobInput.parse(raw)
            const [r] =
              await q`insert into jobs(hub_id,title,company_name,description,requirements,job_type,location,remote_policy,pay_min,pay_max,currency,application_method,external_url,expires_at,status) values(${id()},${j.title},${j.company || 'Confidential'},${j.description},${j.requirements},${j.kind},${j.city},${j.policy},${j.minimum || null},${j.maximum || null},${j.currency},${j.external ? 'external' : 'internal'},${j.external || null},${j.expiry + 'T23:59:59Z'},'active') returning id`
            next = '/jobs/' + r.id
            break
          }
          case 'apply': {
            const [eligible] =
              await q`select id from jobs where id=${id()} and posted_by<>auth.uid() and application_method='internal' and wc.contribute(hub_id) and status='active' and expires_at>now()`
            if (!eligible) throw Error()
            const pdf = await file('resume')
            if (!pdf) throw Error()
            await q`insert into job_applications(job_id,resume_path,cover_note) values(${id()},${pdf},${z.string().max(2000).parse(raw.note)})`
            break
          }
          case 'stage':
            if (
              !(
                await q`update job_applications set stage=${z.enum(stages).parse(value)} where id=${id()} and wc.hiring(job_id) returning id`
              ).length
            )
              throw Error()
            break
          case 'resource': {
            const r = resourceInput.parse(raw)
            if (!(await q`select wc.contribute(${id()}) allowed`)[0].allowed) throw Error()
            const pdf = r.link ? null : await file('resource')
            if (!r.link && !pdf) throw Error()
            await q`insert into resources(hub_id,title,description,url,file_path) values(${id()},${r.title},${r.description},${r.link || null},${pdf})`
            break
          }
          case 'rank':
            if (
              !(
                await q`delete from votes where resource_id=${id()} and user_id=auth.uid() returning value`
              ).length
            )
              await q`insert into votes(target_type,target_id,value) values('resource',${id()},1)`
            break
          case 'review':
            await q`select wc.moderate(${id()},${z.enum(['approve_resource', 'reject_resource', 'approve_job', 'close_job']).parse(value)},${other()})`
            break
          case 'send': {
            await q`select wc.throttle('message')`
            const body = z.string().trim().max(8000).parse(raw.body)
            const f = await file('attachment')
            const [r] = await q`select wc.send(${id()},${body},${f}) as thread`
            next = '/messages/' + r.thread
            break
          }
          case 'connect':
            await q`select wc.throttle('connect')`
            await q`select wc.connect(${id()},${z.enum(['accept', 'accept_chat', 'block', 'unblock', 'request']).parse(value)})`
            break
          case 'receipts':
            await q`update user_settings set visibility_settings=jsonb_set(visibility_settings,'{receipts}',to_jsonb(${value === 'on'}::boolean)) where user_id=auth.uid()`
            break
          case 'readChat':
            await q`update conversation_participants set last_read_at=now() where user_id=auth.uid() and conversation_id=${id()}`
            break
          case 'view':
            await q`select wc.view_profile(${id()})`
            return
          case 'report': {
            const r = reportInput.parse(raw)
            await q`select wc.throttle('report')`
            await q`insert into reports(target_type,target_id,reason,details) values(${r.kind},${id()},${r.reason},${r.details})`
            next = path + (path.includes('?') ? '&' : '?') + 'reported=1'
            break
          }
          case 'resolve': {
            const [r] =
              await q`select * from reports where id=${id()} and status='open' and wc.staff(hub_id)`
            const action = z
              .enum([
                'dismiss',
                'remove_post',
                'remove_comment',
                'warn',
                'mute7',
                'mute30',
                'ban',
                'platform_ban',
                'close_job',
              ])
              .parse(value)
            if (
              !r ||
              (action === 'remove_post' && r.target_type !== 'post') ||
              (action === 'remove_comment' && r.target_type !== 'comment') ||
              (action === 'close_job' && r.target_type !== 'job')
            )
              throw Error()
            await q`select wc.moderate(${r.hub_id},${action},${other()},${id()})`
            break
          }
          default:
            throw Error()
        }
      })
  } catch (err) {
    const code =
      err instanceof z.ZodError
        ? 'invalid'
        : (err as { code?: string }).code === '23505'
          ? 'duplicate'
          : err instanceof Error && err.message === 'rate_limit'
            ? 'limit'
            : 'denied'
    console.warn('extended_action_failed', op, code, (err as { code?: string }).code)
    if (op === 'view') return
    redirect(path + (path.includes('?') ? '&' : '?') + 'issue=' + code)
  }
  if (op === 'view') return
  revalidatePath('/', 'layout')
  redirect(next)
}
