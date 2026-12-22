import Home from '@/components/member-shell'
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  return <Home alerts filter={String((await searchParams).filter || '').slice(0, 20)} />
}
