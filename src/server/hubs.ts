import { samples, en } from '@/messages/en'
import { configured, demo } from './config'
import { transaction } from './db'
import { cache } from 'react'
export type Hub = {
  id?: string
  slug: string
  name: string
  description: string
  tags: string[]
  member_count: number
  rules: string
  type?: string
  industry?: string
  location?: string
  role?: string
  status?: string
  staff?: boolean
  owner?: boolean
  active?: number
  parent_hub_id?: string
  invited?: boolean
  frequency?: string
}
export async function hubs(
  search = '',
  slug = '',
  filter: Record<string, string> = {},
): Promise<Hub[]> {
  if (!configured && !demo)
    return samples
      .map(([name, description, tags, member_count]) => ({
        name,
        slug: name.toLowerCase().replace(/[^a-z]+/g, '-'),
        description,
        tags: tags.split(','),
        member_count,
        rules: en.guidance,
      }))
      .filter(
        (h) =>
          (!slug || h.slug === slug) &&
          [h.name, ...h.tags].join(' ').toLowerCase().includes(search.toLowerCase()),
      )
  return transaction(
    (q) =>
      q<
        Hub[]
      >`select h.*,m.role,m.status,wc.staff(h.id) staff,wc.staff(h.id,true) owner,exists(select from hub_invites i where i.hub_id=h.id and i.user_id=auth.uid() and expires_at>now()) invited,(select frequency from hub_preferences where hub_id=h.id and user_id=auth.uid()) frequency,(select count(*) from posts p where p.hub_id=h.id and p.created_at>now()-interval '7 days') recent from hubs h left join hub_members m on m.hub_id=h.id and m.user_id=auth.uid() where (${slug}='' or h.slug=${slug}) and strpos(lower(h.name||' '||array_to_string(h.tags,',')),lower(${search}))>0 and strpos(lower(coalesce(h.industry,'')),lower(${filter.industry || ''}))>0 and strpos(lower(coalesce(h.location,'')),lower(${filter.city || ''}))>0 and (${filter.type || ''}='' or h.type=${filter.type || ''}) and member_count>=${Math.min(2147483647, Math.max(0, Math.floor(Number(filter.size) || 0)))} order by case when ${filter.sort || ''}='newest' then h.created_at end desc,case when ${filter.sort || ''}='active' then (select count(*) from posts where hub_id=h.id and created_at>now()-interval '7 days') end desc,h.member_count desc,h.created_at,h.id limit 24`,
  )
}
export const bySlug = cache(async (s: string) => (await hubs('', s))[0])
