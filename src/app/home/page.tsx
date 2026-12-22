import Home from '@/components/member-shell'
export default async function Page({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  return <Home sort={(await searchParams).sort} />
}
