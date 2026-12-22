import { z } from 'zod'
export const email = z
  .string()
  .trim()
  .max(254)
  .pipe(z.email())
  .transform((s) => s.toLowerCase())
export const password = z.string().min(12).max(128)
export const authInput = z.discriminatedUnion('action', [
  z.object({ action: z.literal('sign-up'), email, password }),
  z.object({ action: z.literal('sign-in'), email, password: z.string().min(1).max(256) }),
  z.object({ action: z.literal('reset-password'), password }),
  z.object({ action: z.enum(['forgot-password', 'magic-link', 'verify']), email }),
  z.object({ action: z.enum(['google', 'sign-out']) }),
])
export const screens = [
  'sign-up',
  'sign-in',
  'forgot-password',
  'reset-password',
  'magic-link',
  'verify',
] as const
export type Screen = (typeof screens)[number]
