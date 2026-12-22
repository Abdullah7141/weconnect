import { HubForm } from '@/components/forms'
import { member } from '@/server/db'
import { redirect } from 'next/navigation'
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ parent?: string }>
}) {
  if (!(await member())) redirect('/sign-in')
  return (
    <section className="wrap py-12 max-w-2xl stack">
      <h1 className="text-3xl">Create a hub</h1>
      <HubForm p={{}} parent={(await searchParams).parent} />
    </section>
  )
}
