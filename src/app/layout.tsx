import { Live } from '@/components/live'
import { demo } from '@/server/config'
import { Feedback } from '@/components/feedback'
import { Suspense } from 'react'
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import './globals.css'
import { headers } from 'next/headers'
import Link from 'next/link'
import Image from 'next/image'
import { Bell } from 'lucide-react'
import { Theme, Mobile } from '@/components/controls'
import { Button } from '@/components/ui/button'
import { en as t } from '@/messages/en'
import { viewer } from '@/server/supabase'
export const metadata = {
  title: { default: t.name + ' | ' + t.headline, template: '%s | ' + t.name },
  description: t.description,
}
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await viewer()
  const links = (
    <>
      <Link href="/hubs">{t.browse}</Link>
      <Link href="/events">Events</Link>
      <Link href="/jobs">Jobs</Link>
      <Link href="/search">Search</Link>
      {user && <Link href="/messages">Messages</Link>}
    </>
  )
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          nonce={(await headers()).get('x-nonce') ?? undefined}
          dangerouslySetInnerHTML={{
            __html:
              "try{if((localStorage.theme|| (matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))==='dark')document.documentElement.classList.add('dark')}catch{}",
          }}
        />
        <Link className="sr-only focus:not-sr-only" href="#main">
          {t.skip}
        </Link>
        <header className="border-b border-line bg-surface">
          <div className="wrap flex items-center justify-between h-[76px] gap-2">
            <Link href="/" className="brand flex items-center gap-2 text-[23px] sm:text-[26px]">
              <Image src="/icon.svg" width={38} height={36} alt="" unoptimized />
              {t.name}
            </Link>
            <nav
              aria-label={t.nav}
              className="hidden lg:flex items-center gap-5 lg:gap-9 text-sm font-medium"
            >
              {links}
            </nav>
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="hidden lg:block">
                <Theme />
              </div>
              {user ? (
                <>
                  <Link href="/notifications" aria-label={t.notifications}>
                    <Bell size={20} />
                  </Link>
                  <Link href="/home">{t.home}</Link>
                </>
              ) : (
                <>
                  <Link href="/sign-in" className="hidden sm:block text-sm font-semibold">
                    {t.login}
                  </Link>
                  <Button asChild className="px-3 sm:px-5">
                    <Link href="/sign-up">{t.register}</Link>
                  </Button>
                </>
              )}
              <Mobile>
                {links}
                <Link href={user ? '/home' : '/sign-in'}>{user ? t.home : t.login}</Link>
              </Mobile>
            </div>
          </div>
        </header>
        {user && <Live demo={demo} />}
        <main id="main">
          <Suspense>
            <Feedback />
          </Suspense>
          {children}
        </main>
        <footer className="wrap border-t border-line py-8 text-sm flex items-center justify-between text-muted">
          <span>
            © {new Date().getFullYear()} {t.name}
          </span>
          <Theme />
        </footer>
      </body>
    </html>
  )
}
