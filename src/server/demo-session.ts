import 'server-only'
import { createHmac, randomBytes } from 'node:crypto'
const runtime = globalThis as typeof globalThis & { wcSecret?: Buffer }
export function ticket(id: string) {
  return (
    id +
    '.' +
    createHmac('sha256', (runtime.wcSecret ??= randomBytes(32)))
      .update(id)
      .digest('hex')
  )
}
