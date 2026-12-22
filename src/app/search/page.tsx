import { transaction } from '@/server/db'
import { configured, demo } from '@/server/config'
import { path } from '@/components/feed'
import { Query } from '@/components/extended/query'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { redirect } from 'next/navigation'
export const metadata = { title: 'Search' }
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>
}) {
  if (!configured && !demo) redirect('/hubs')
  const args = await searchParams
  const tabs = ['All', 'Hubs', 'Posts', 'Members', 'Jobs', 'Events']
  const term = String(args.q || '')
      .trim()
      .slice(0, 80),
    tab = tabs.includes(args.tab) ? args.tab : 'All',
    scope = String(args.hub || '').slice(0, 80)
  const rows = await transaction((q) => q`select * from wc.search(${term},${tab},${scope})`)
  const hubs = await transaction((q) => q`select name,slug from hubs order by name limit 100`)
  function mark(s: string) {
    const i = s.toLowerCase().indexOf(term.toLowerCase())
    return !term || i < 0 ? (
      s
    ) : (
      <>
        {s.slice(0, i)}
        <mark>{s.slice(i, i + term.length)}</mark>
        {s.slice(i + term.length)}
      </>
    )
  }
  return (
    <section className="wrap py-12 max-w-4xl stack">
      <h1 className="text-4xl">Search weconnect</h1>
      <form className="grid sm:grid-cols-[1fr_200px_auto] items-center gap-3">
        <Query initial={term} />
        <select name="hub" aria-label="Filter by hub" defaultValue={scope}>
          <option value="">All hubs</option>
          {hubs.map((h) => (
            <option key={h.slug} value={h.slug}>
              {h.name}
            </option>
          ))}
        </select>
        <input type="hidden" name="tab" value={tab} />
        <Button>Search</Button>
      </form>
      <nav className="flex gap-3 flex-wrap">
        {tabs.map((v) => (
          <Link
            key={v}
            className={'chip ' + (tab === v ? '!bg-primary !text-white' : '')}
            href={'/search?' + new URLSearchParams({ q: term, hub: scope, tab: v })}
          >
            {v}
          </Link>
        ))}
      </nav>
      {!rows.length && <p>No matches. Try a shorter phrase or clear the hub filter.</p>}
      {rows.map((r) => (
        <Link
          className="panel space-y-2 hover:border-primary"
          key={r.item}
          href={
            r.kind === 'Members'
              ? '/people/' + r.username
              : r.kind === 'Hubs'
                ? '/hubs/' + r.hub
                : r.kind === 'Posts'
                  ? path(r.hub, r.item, r.label)
                  : '/' + r.kind.toLowerCase() + '/' + r.item
          }
        >
          <small>{r.kind}</small>
          <h3>{mark(r.label)}</h3>
          <p>{mark(r.detail || '')}</p>
        </Link>
      ))}
    </section>
  )
}
