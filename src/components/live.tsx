'use client'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
export function Live({ demo }: { demo: boolean }) {
  const name = usePathname(),
    router = useRouter()
  useEffect(() => {
    const post = name.split('/posts/')[1]?.slice(0, 36)
    function update() {
      if (
        !document.hidden &&
        !document.querySelector('textarea:focus,input:focus') &&
        (post ||
          name.startsWith('/messages') ||
          name.startsWith('/events/') ||
          name === '/notifications' ||
          name === '/home' ||
          (name.startsWith('/hubs/') &&
            !name.includes('/settings') &&
            !name.includes('/compose') &&
            name != '/hubs/new'))
      )
        router.refresh()
    }
    const timer = setInterval(update, demo ? 7500 : 60000)
    const source = demo ? null : new EventSource('/api/live' + (post ? '?post=' + post : ''))
    if (source) source.onmessage = update
    return () => {
      clearInterval(timer)
      source?.close()
    }
  }, [name, router, demo])
  return null
}
