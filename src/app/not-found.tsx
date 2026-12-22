import Link from 'next/link'
import { en as t } from '@/messages/en'
export default function Missing() {
  return (
    <section className="wrap py-24 space-y-5">
      <h1 className="text-3xl">{t.missing}</h1>
      <Link className="link" href="/">
        {t.return}
      </Link>
    </section>
  )
}
