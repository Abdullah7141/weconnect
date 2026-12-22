import Home from '@/components/member-shell'
export default async function Page({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  return <Home saved sort={(await searchParams).sort} />
}
