import 'server-only'
import postgres from 'postgres'
import { viewer } from './supabase'
import { configured, demo } from './config'
import { cache } from 'react'
let pool: ReturnType<typeof postgres> | undefined
export async function transaction<T>(work: (q: postgres.TransactionSql) => Promise<T>) {
  const user = await viewer()
  if (demo) {
    const db = await (await import('./demo')).localDB()
    return db.transaction(async (tx) => {
      await tx.exec('set local role weconnect_api')
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user?.id ?? ''])
      // Only the parameterized template tag is supported by the preview adapter.
      const tag = async (parts: TemplateStringsArray, ...values: unknown[]) => {
        const sql = parts.reduce((s, x, i) => s + (i ? '$' + i : '') + x, '')
        return (await tx.query(sql, values)).rows
      }
      return work(tag as unknown as postgres.TransactionSql)
    })
  }
  if (!configured) throw Error('Missing configuration')
  pool ??= postgres(process.env.DATABASE_URL!, {
    prepare: false,
    max: 4,
    idle_timeout: 15,
    connect_timeout: 5,
  })
  return pool.begin(async (q) => {
    await q.unsafe('set local role weconnect_api')
    await q`select set_config('request.jwt.claim.sub',${user?.id ?? ''},true)`
    return work(q)
  })
}
export const member = cache(async () => {
  const user = await viewer()
  if (!user) return null
  const rows = await transaction(
    (q) =>
      q<
        { display_name: string; username: string }[]
      >`select display_name,username from public.users where id=auth.uid() and wc.active()`,
  )
  return rows[0] ?? null
})
