import { Action } from '@/components/action'
import { viewer } from '@/server/supabase'
import { demo } from '@/server/config'
import Link from 'next/link'
import { hubs } from '@/server/hubs'
import { Cards } from '@/components/hubs'
import { en as t } from '@/messages/en'
import { Button } from '@/components/ui/button'
import { configured } from '@/server/config'
export const metadata = { title: t.browse }
export default async function Directory({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>
}) {
  const filters = Object.fromEntries(
    Object.entries(await searchParams).filter(([, v]) => typeof v === 'string' && v.length <= 120),
  )
  const { q } = filters
  const search = typeof q === 'string' ? q.slice(0, 80).trim() : ''
  return (
    <div className="wrap py-14 min-h-[75vh]">
      <h1 className="text-4xl">{t.browse}</h1>
      <div className="mt-5">
        {(await viewer()) ? (
          <Link className="link" href="/hubs/new">
            + Create hub
          </Link>
        ) : (
          demo && (
            <Action op="demo" primary back="/hubs">
              Try demo
            </Action>
          )
        )}
      </div>
      <form className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 my-8">
        <input
          name="q"
          type="search"
          maxLength={80}
          defaultValue={search}
          placeholder={t.search}
          aria-label={t.search}
        />
        {(configured || demo) && (
          <>
            <input
              name="industry"
              placeholder="Industry"
              aria-label="Industry"
              defaultValue={filters.industry}
            />
            <input
              name="city"
              placeholder="Location"
              aria-label="Location"
              defaultValue={filters.city}
            />
            <select name="type" aria-label="Access" defaultValue={filters.type}>
              <option value="">All access types</option>
              <option value="public">Public</option>
              <option value="request">Request</option>
              <option value="invite">Invite only</option>
            </select>
            <input
              name="size"
              aria-label="Minimum members"
              type="number"
              min="0"
              placeholder="Minimum members"
              defaultValue={filters.size}
            />
            <select aria-label="Sort hubs" name="sort" defaultValue={filters.sort}>
              <option value="trending">Trending</option>
              <option value="active">Most active</option>
              <option value="newest">Newest</option>
            </select>
          </>
        )}
        <Button className="h-auto shrink-0">{t.search}</Button>
      </form>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Cards items={await hubs(search, '', filters)} />
      </div>
      {!configured && <p className="mt-6 text-sm">{t.sample}</p>}
    </div>
  )
}
