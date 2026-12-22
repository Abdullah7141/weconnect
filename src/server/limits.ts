import 'server-only'
import { createHmac } from 'node:crypto'
import { headers } from 'next/headers'
import { transaction } from './db'
export function digest(s: string) {
  return createHmac('sha256', process.env.AUTH_SECRET!).update(s).digest('hex')
}
export async function allowed(email?: string) {
  const h = await headers()
  // Only trust the deployment proxy. Local traffic shares one bucket.
  const ip = process.env.VERCEL ? h.get('x-vercel-forwarded-for')?.split(',')[0] : 'local'
  return transaction(async (q) => {
    const [row] = await q`select wc.auth_attempt(${digest('ip:' + ip)},40) as ok`
    if (!row.ok || !email) return Boolean(row.ok)
    const [account] = await q`select wc.auth_attempt(${digest('email:' + email)},10) as ok`
    return Boolean(account.ok)
  })
}
