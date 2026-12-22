'use client'
import { useState, useEffect } from 'react'
export function Query({ initial }: { initial: string }) {
  const [query, set] = useState(initial),
    [options, update] = useState<string[]>([])
  useEffect(() => {
    if (query.trim().length < 2) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      fetch('/api/suggest?q=' + encodeURIComponent(query), { signal: controller.signal })
        .then((r) => r.json())
        .then(update)
        .catch(() => {})
    }, 220)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])
  return (
    <>
      <input
        name="q"
        list="suggestions"
        value={query}
        type="search"
        aria-label="Search weconnect"
        onChange={(e) => set(e.target.value)}
        placeholder="Search people, posts, hubs, jobs and events"
        maxLength={80}
      />
      <datalist id="suggestions">
        {query.length >= 2 && options.map((v, i) => <option key={i} value={v} />)}
      </datalist>
    </>
  )
}
