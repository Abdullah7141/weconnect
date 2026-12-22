import { Action } from '@/components/action'
import { demo } from '@/server/config'
import Link from 'next/link'
import { screens } from '@/lib/auth'
import { en as t } from '@/messages/en'
import { notFound, redirect } from 'next/navigation'
import { configured } from '@/server/config'
import { AuthForm } from '@/components/auth-form'
import { cookies } from 'next/headers'
import { z } from 'zod'
type Props = { params: Promise<{ screen: string }>; searchParams: Promise<Record<string, string>> }
export async function generateMetadata({ params }: Props) {
  const screen = z.enum(screens).safeParse((await params).screen)
  return { title: screen.success ? t.auth[screen.data][0] : t.missing, robots: { index: false } }
}
export default async function Auth({ params, searchParams }: Props) {
  const screen = z.enum(screens).safeParse((await params).screen).data ?? notFound()
  if (screen === 'reset-password' && !(await cookies()).has('wc-recovery'))
    redirect('/forgot-password?error=expired')
  const { error, sent, changed } = await searchParams
  return (
    <div className="wrap max-w-[450px] py-12 min-h-[78vh]">
      <section className="panel sm:p-9 space-y-5 text-sm font-medium">
        <h1 className="text-3xl">{t.auth[screen][0]}</h1>
        <p>{t.auth[screen][1]}</p>
        {!configured ? (
          <p className="p-3 rounded-md bg-[var(--soft)]">{t.setup}</p>
        ) : error && Object.hasOwn(t.errors, error) ? (
          <p role="alert">
            {t.errors[error as keyof typeof t.errors]}{' '}
            {error === 'unverified' && (
              <Link href="/verify" className="link">
                {t.auth.verify[2]}
              </Link>
            )}
          </p>
        ) : (
          (sent || changed) && <p role="status">{changed ? t.changed : t.sent}</p>
        )}
        {demo && (
          <div className="stack">
            <p>
              Try a temporary local account. Use fictional details. Demo data resets on server
              restart.
            </p>
            <Action primary op="demo" back="/">
              Try demo
            </Action>
          </div>
        )}
        <AuthForm screen={screen} enabled={configured} />
      </section>
    </div>
  )
}
