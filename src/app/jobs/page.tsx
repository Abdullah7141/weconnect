import { Board } from '@/components/extended/board'
export const metadata = { title: 'Jobs' }
export default function Page() {
  return (
    <section className="wrap py-12 stack max-w-3xl">
      <h1 className="text-4xl">Jobs</h1>
      <Board tab="Jobs" />
    </section>
  )
}
