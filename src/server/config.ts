import 'server-only'
export const site = new URL(process.env.APP_URL || 'http://localhost:3000')
export const secure = site.protocol === 'https:'
export const configured = Boolean(
  process.env.SUPABASE_URL &&
  process.env.SUPABASE_PUBLISHABLE_KEY &&
  process.env.DATABASE_URL &&
  (process.env.AUTH_SECRET?.length ?? 0) >= 32,
)
if (configured && !secure && !['127.0.0.1', 'localhost'].includes(site.hostname))
  throw Error('HTTPS required')
export const cookiePolicy = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' }
export const demo =
  process.env.WECONNECT_DEMO === '1' &&
  !configured &&
  !process.env.DATABASE_URL &&
  !process.env.SUPABASE_URL &&
  !process.env.VERCEL &&
  ['127.0.0.1', 'localhost'].includes(site.hostname)
