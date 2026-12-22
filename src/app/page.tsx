import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Compass } from 'lucide-react'
import { en as t } from '@/messages/en'
import { Button } from '@/components/ui/button'
import { Rail } from '@/components/controls'
import { Cards } from '@/components/hubs'
import { hubs } from '@/server/hubs'
import { configured } from '@/server/config'
import { viewer } from '@/server/supabase'
export default async function Landing() {
  const user = await viewer()
  return (
    <>
      <section className="hero wrap">
        <div>
          <h1>
            {t.headline}
            <br />
            <span className="relative text-[var(--accent)]">
              {t.accent}
              <svg
                className="absolute -bottom-[.19em] end-0 w-[55%]"
                viewBox="0 0 250 17"
                aria-hidden
              >
                <path fill="#ffb522" d="M1 13 Q98 -9 245 8 Q251 10 247 14 Q125 5 5 17Z" />
              </svg>
            </span>
          </h1>
          <p className="mt-8 max-w-[485px] text-lg lg:text-xl !leading-relaxed">{t.intro}</p>
          <div className="flex flex-wrap mt-8 gap-3">
            <Button size="lg" asChild className="max-lg:px-4 max-lg:text-sm">
              <Link href={user ? '/home' : '/sign-up'}>
                {user ? t.home : t.cta}
                <ArrowRight size={19} />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="max-lg:px-4 max-lg:text-sm">
              <Link href="/hubs">
                <Compass size={19} />
                {t.browse}
              </Link>
            </Button>
          </div>
        </div>
        <Image
          src="/community.png"
          alt={t.art}
          width={1536}
          height={1024}
          sizes="(max-width:767px) 90vw, 580px"
          priority
        />
      </section>
      <section className="border-y border-line bg-surface py-12">
        <div className="wrap">
          <Rail>
            <Cards items={await hubs()} />
          </Rail>
          {!configured && <p className="text-xs mt-5">{t.sample}</p>}
        </div>
      </section>
      <section className="wrap py-20" id="how">
        <h2>{t.how}</h2>
        <div className="grid md:grid-cols-3 gap-10 mt-10">
          {t.steps.map(([a, b], i) => (
            <div key={a}>
              <span className="link">0{i + 1}</span>
              <h3 className="my-3">{a}</h3>
              <p>{b}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="wrap panel mb-14" id="pricing">
        <h2>{t.pricing}</h2>
        <p className="mt-3">{t.pricingText}</p>
      </section>
    </>
  )
}
