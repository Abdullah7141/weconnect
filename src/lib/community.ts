import { z } from 'zod'
export function slug(s: string) {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-|-$/g, '')
}
const text = (n: number) => z.string().trim().min(1).max(n)
const list = (n: number) =>
  z
    .string()
    .transform((s) => [
      ...new Set(
        s
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
      ),
    ])
    .pipe(z.array(text(60)).max(n))
const url = z
  .url({ protocol: /^https$/ })
  .max(1500)
  .or(z.literal(''))
export const profile = z.object({
  name: text(80),
  username: z.string().regex(/^[a-z0-9_]{3,30}$/),
  role: text(100),
  industry: text(100),
  skills: list(15),
  location: z.string().max(120),
  headline: z.string().max(120),
  company: z.string().max(120),
  bio: z.string().max(800),
  portfolio: url,
  years: z.coerce.number().int().min(0).max(100),
  discoverable: z.enum(['on', 'off']).default('off'),
  work: z.enum(['on', 'off']).default('off'),
  email: z.enum(['on', 'off']).default('off'),
  showLocation: z.enum(['on', 'off']).default('off'),
})
export const hub = z.object({
  name: text(100),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .max(80)
    .refine((v) => v !== 'new'),
  description: text(2000),
  rules: text(3000),
  type: z.enum(['public', 'request', 'invite']),
  tags: list(20),
  industry: text(100),
  location: z.string().max(120),
  parent: z.uuid().or(z.literal('')).default(''),
})
const postFields = z.object({
  title: text(220),
  body: text(30000),
  type: z.enum(['discussion', 'question', 'share', 'poll', 'achievement']),
  link: url,
  tags: list(5),
  options: z
    .string()
    .transform((v) => [
      ...new Set(
        v
          .split('\n')
          .map((a) => a.trim())
          .filter(Boolean),
      ),
    ])
    .pipe(z.array(text(160)).max(6)),
  deadline: z.iso.datetime().or(z.literal('')),
})
export const editPost = postFields.refine((v) => v.type !== 'share' || v.link)
export const post = postFields
  .refine(
    (v) =>
      v.type !== 'poll' ||
      (v.options.length >= 2 && (!v.deadline || Date.parse(v.deadline) > Date.now())),
  )
  .refine((v) => v.type !== 'share' || v.link)
export const ops = z.enum([
  'demo',
  'profile',
  'create',
  'settings',
  'join',
  'post',
  'edit',
  'comment',
  'vote',
  'react',
  'save',
  'poll',
  'answer',
  'moderate',
  'invite',
  'read',
  'endorse',
  'preference',
])
export const reply = text(8000)
