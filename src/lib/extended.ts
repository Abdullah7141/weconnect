import { z } from 'zod'
const text = (n: number) => z.string().trim().min(1).max(n)
const link = z
  .url({ protocol: /^https$/ })
  .max(1500)
  .refine((v) => URL.canParse(v) && !new URL(v).username && !new URL(v).password)
const optional = link.or(z.literal(''))
const date = z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/)
export const eventInput = z
  .object({
    title: text(200),
    description: text(5000),
    start: date,
    timezone: text(80).refine((v) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: v })
        return true
      } catch {
        return false
      }
    }),
    duration: z.coerce.number().int().min(1).max(10080),
    location: z.enum(['physical', 'online', 'hybrid']),
    address: z.string().trim().max(500),
    link: optional,
    capacity: z.coerce.number().int().min(0).max(100000),
    deadline: date.or(z.literal('')),
  })
  .refine((e) => (e.location === 'physical' || e.link) && (e.location === 'online' || e.address))
export const kinds = [
  'full-time',
  'part-time',
  'contract',
  'freelance',
  'mentorship',
  'collaboration',
] as const
export const stages = ['applied', 'shortlisted', 'rejected', 'hired'] as const
export const reasons = [
  'spam',
  'harassment',
  'misinformation',
  'scam',
  'off-topic',
  'other',
] as const
const amount = z.string().regex(/^(?:\d{1,12}(?:\.\d{1,2})?)?$/)
export const jobInput = z
  .object({
    title: text(180),
    company: z.string().trim().max(180),
    description: text(7000),
    requirements: text(4000),
    kind: z.enum(kinds),
    city: text(140),
    policy: z.enum(['remote', 'hybrid', 'onsite']),
    minimum: amount,
    maximum: amount,
    currency: z.enum(['USD', 'INR', 'GBP', 'EUR', 'AED', 'CAD', 'AUD']),
    external: optional,
    expiry: z.iso.date(),
  })
  .refine(
    (j) =>
      Date.parse(j.expiry + 'T23:59:59Z') > Date.now() &&
      (!j.minimum || !j.maximum || Number(j.minimum) <= Number(j.maximum)),
  )
export const resourceInput = z.object({ title: text(180), link: optional, description: text(2000) })
export const reportInput = z.object({
  kind: z.enum(['post', 'comment', 'profile', 'job', 'message']),
  reason: z.enum(reasons),
  details: z.string().trim().max(2000),
})
export const commands = z.enum([
  'event',
  'rsvp',
  'job',
  'apply',
  'stage',
  'resource',
  'review',
  'rank',
  'send',
  'connect',
  'report',
  'resolve',
  'receipts',
  'readChat',
  'demoRole',
  'view',
])
export function calendarTime(time: string | Date) {
  return new Date(time)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z/, 'Z')
}
export function escapeCalendar(s: string) {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/[\r\n]+/g, '\\n')
    .replace(/[,;]/g, '\\$&')
}
