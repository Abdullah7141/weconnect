'use client'
import { Button } from '@/components/ui/button'
import { en as t } from '@/messages/en'
export default function Failure({ reset }: { reset: () => void }) {
  return (
    <section className="wrap py-24 space-y-5">
      <h1 className="text-3xl">{t.unavailable}</h1>
      <Button onClick={reset}>{t.retry}</Button>
    </section>
  )
}
