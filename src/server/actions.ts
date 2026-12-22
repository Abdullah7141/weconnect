'use server'
import { upload } from './media'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { profile, hub, post, editPost, ops, reply, slug } from '@/lib/community'
import { transaction } from './db'
import { viewer } from './supabase'
import { demo, cookiePolicy, site } from './config'
import { ticket } from './demo-session'
export async function act(form: FormData) {
  const raw = Object.fromEntries(form)
  const op = ops.parse(raw.op)
  if ((await headers()).get('origin') !== site.origin) throw Error('Invalid origin')
  if (op === 'demo' && demo) {
    const db = await (await import('./demo')).localDB()
    const id = crypto.randomUUID()
    await db.query('insert into auth.users values($1,$2,now())', [id, id + '@example.test'])
    ;(await cookies()).set('wc-demo', ticket(id), cookiePolicy)
    redirect('/onboarding')
  }
  const user = await viewer()
  if (!user) redirect('/sign-in')
  if (!user.verified && !['profile', 'join', 'read'].includes(op)) redirect('/verify')
  const back =
    typeof raw.back === 'string' &&
    /^\/[a-zA-Z0-9_\-/]*$/.test(raw.back) &&
    !raw.back.startsWith('//')
      ? raw.back
      : '/home'
  let next = back
  try {
    await transaction(async (q) => {
      const id = () => z.uuid().parse(raw.id)
      const other = () => z.uuid().parse(raw.other)
      async function attach(kind: string, target: string) {
        if (!user?.verified) return
        const files = await upload(form, user.id, kind === 'post' ? 5 : 1)
        for (const f of files)
          await q`select wc.add_image(${kind},${target},${f.path},${f.n},${f.alt})`
      }
      if (op === 'profile') {
        const p = profile.parse(raw)
        await q`update users set display_name=${p.name},username=${p.username},role_title=${p.role},industry=${p.industry},headline=${p.headline},company=${p.company},bio=${p.bio},years_experience=${p.years},portfolio_links=string_to_array(${p.portfolio},','),discoverable=${p.discoverable === 'on'},open_to_work=${p.work === 'on'} where id=auth.uid()`
        await q`update user_settings set location=${p.location},visibility_settings=visibility_settings||${JSON.stringify({ email: p.email === 'on', location: p.showLocation === 'on' })}::jsonb,onboarded_at=coalesce(onboarded_at,now()) where user_id=auth.uid()`
        await q`select wc.set_skills(string_to_array(${p.skills.join(',')},','))`
        await attach('profile', user.id)
        next = back === '/onboarding' ? '/home' : '/people/' + p.username
      } else if (op === 'create' || op === 'settings') {
        const h = hub.parse(raw)
        if (op === 'create')
          await q`insert into hubs(name,slug,description,rules,type,tags,industry,location,owner_id,parent_hub_id) values(${h.name},${h.slug},${h.description},${h.rules},${h.type},string_to_array(${h.tags.join(',')},','),${h.industry},${h.location},auth.uid(),${h.parent || null})`
        else if (
          !(
            await q`update hubs set name=${h.name},slug=${h.slug},description=${h.description},rules=${h.rules},type=${h.type},tags=string_to_array(${h.tags.join(',')},','),industry=${h.industry},location=${h.location} where id=${id()} and wc.staff(id,true) returning id`
          ).length
        )
          throw Error()
        const [target] = await q`select id from hubs where slug=${h.slug}`
        await attach('hub', target.id)
        next = '/hubs/' + h.slug
      } else if (op === 'join') await q`select wc.join_hub(${id()})`
      else if (op === 'post' || op === 'edit') {
        const p = (op === 'edit' ? editPost : post).parse(raw)
        if (op === 'edit') {
          if (
            !(
              await q`update posts set title=${p.title},body=${p.body},link_url=${p.link || null},tags=string_to_array(${p.tags.join(',')},',') where id=${id()} and type=${p.type} and author_id=auth.uid() returning id`
            ).length
          )
            throw Error()
        } else {
          const [h] = await q`select slug from hubs where id=${id()} and wc.contribute(id)`
          if (!h) throw Error()
          const [row] =
            await q`insert into posts(hub_id,type,title,body,link_url,tags) values(${id()},${p.type},${p.title},${p.body},${p.link || null},string_to_array(${p.tags.join(',')},',')) returning id`
          await attach('post', row.id)
          if (p.type === 'poll') {
            await q`insert into polls(post_id,deadline) values(${row.id},${p.deadline || null})`
            for (const [i, label] of p.options.entries())
              await q`insert into poll_options(post_id,position,label) values(${row.id},${i + 1},${label})`
          }
          next = '/hubs/' + h.slug + '/posts/' + row.id + '-' + (slug(p.title) || 'post')
        }
      } else if (op === 'comment')
        await q`insert into comments(post_id,parent_id,body) values(${id()},${raw.other ? other() : null},${reply.parse(raw.body)})`
      else if (op === 'vote') {
        const kind = z.enum(['post', 'comment']).parse(raw.kind)
        const v = Number(z.enum(['1', '-1']).parse(raw.value))
        const removed =
          await q`delete from votes where user_id=auth.uid() and target_type=${kind} and target_id=${id()} returning value`
        if (removed[0]?.value !== v)
          await q`insert into votes(target_type,target_id,value) values(${kind},${id()},${v})`
      } else if (op === 'react') {
        const r = z.enum(['helpful', 'insightful', 'congrats']).parse(raw.value)
        if (
          !(
            await q`delete from reactions where user_id=auth.uid() and post_id=${id()} and reaction_type=${r} returning user_id`
          ).length
        )
          await q`insert into reactions(target_type,target_id,reaction_type) values('post',${id()},${r})`
      } else if (op === 'save') {
        if (
          !(
            await q`delete from saved_items where user_id=auth.uid() and target_id=${id()} returning user_id`
          ).length
        )
          await q`insert into saved_items(target_id) values(${id()})`
      } else if (op === 'poll')
        await q`insert into poll_votes(post_id,option_id) values(${id()},${other()})`
      else if (op === 'answer') await q`select wc.accept_answer(${id()},${other()})`
      else if (op === 'moderate')
        await q`select wc.moderate(${id()},${z.enum(['promote', 'demote', 'approve', 'pin', 'unpin', 'lock', 'unlock']).parse(raw.value)},${other()})`
      else if (op === 'invite')
        await q`insert into hub_invites(hub_id,user_id,expires_at) values(${id()},${other()},now()+interval '7 days')`
      else if (op === 'read')
        await q`update notifications set read_at=now() where user_id=auth.uid() and read_at is null`
      else if (op === 'endorse') await q`select wc.endorse(${id()},${other()})`
      else if (op === 'preference') {
        const freq = z.enum(['all', 'muted', 'mentions']).parse(raw.value)
        await q`delete from hub_preferences where user_id=auth.uid() and hub_id=${id()}`
        await q`insert into hub_preferences(hub_id,user_id,frequency) values(${id()},auth.uid(),${freq})`
      }
    })
  } catch (e) {
    const code =
      e instanceof z.ZodError
        ? 'invalid'
        : (e as { code?: string }).code === '23505'
          ? 'duplicate'
          : e instanceof Error && e.message === 'rate_limit'
            ? 'limit'
            : 'denied'
    console.warn('community_action_failed', op, code)
    redirect(back + '?issue=' + code)
  }
  revalidatePath('/', 'layout')
  redirect(next)
}
