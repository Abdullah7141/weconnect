import 'server-only'
import { createServerClient, type CookieMethodsServer } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { ticket } from './demo-session'
import { configured, cookiePolicy, demo } from './config'
export function client(store: CookieMethodsServer) {
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: cookiePolicy,
    cookies: store,
  })
}
export async function authClient() {
  const jar = await cookies()
  return client({
    getAll: () => jar.getAll(),
    setAll(list) {
      for (const { name, value, options } of list)
        jar.set(name, value, { ...options, ...cookiePolicy })
    },
  })
}
// Validate in the data layer even if a request bypasses the refresh proxy.
export const viewer = cache(async () => {
  if (demo) {
    const token = (await cookies()).get('wc-demo')?.value
    const id = token?.split('.')[0]
    return id && ticket(id) === token ? { id, verified: true } : null
  }
  if (!configured) return null
  const jar = await cookies()
  if (!jar.getAll().some((c) => c.name.startsWith('sb-'))) return null
  const {
    data: { user },
  } = await client({ getAll: () => jar.getAll(), setAll: () => undefined }).auth.getUser()
  return user ? { id: user.id, verified: Boolean(user.email_confirmed_at) } : null
})
