'use client'
import { useEffect, useState } from 'react'
import { run } from '@/server/extended'
export function TimeZone() {
  const [tz, set] = useState('UTC')
  useEffect(() => {
    const input = document.getElementById('wc-timezone') as HTMLInputElement
    if (input) input.value = Intl.DateTimeFormat().resolvedOptions().timeZone
  }, [])
  return (
    <label>
      Time zone
      <input
        id="wc-timezone"
        name="timezone"
        defaultValue={tz}
        onChange={(e) => set(e.target.value)}
        required
      />
    </label>
  )
}
export function Local({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {new Date(iso).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}
    </time>
  )
}
export function Viewed({ id }: { id: string }) {
  useEffect(() => {
    const f = new FormData()
    f.set('op', 'view')
    f.set('id', id)
    void run(f)
  }, [id])
  return null
}
