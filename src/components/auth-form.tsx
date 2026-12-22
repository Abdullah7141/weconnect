'use client'
import { useState } from 'react'
import { type Screen, authInput } from '@/lib/auth'
import { en as t } from '@/messages/en'
import { Button } from './ui/button'
import { Eye, EyeOff } from 'lucide-react'
import Link from 'next/link'
export function AuthForm({ screen, enabled }: { screen: Screen; enabled: boolean }) {
  const [shown, show] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const [busy, setBusy] = useState(false)
  const login = screen === 'sign-in',
    signup = screen === 'sign-up'
  const Icon = shown ? EyeOff : Eye
  return (
    <>
      {(login || signup) && (
        <>
          <form method="post" action="/api/auth">
            <Button
              className="w-full"
              variant="outline"
              name="action"
              value="google"
              disabled={!enabled}
            >
              {t.google}
            </Button>
          </form>
          <p className="text-center text-sm">{t.or}</p>
        </>
      )}
      <form
        action="/api/auth"
        method="post"
        className="grid gap-5"
        onSubmit={(e) => {
          if (!authInput.safeParse(Object.fromEntries(new FormData(e.currentTarget))).success) {
            e.preventDefault()
            setInvalid(true)
          } else setBusy(true)
        }}
      >
        <input type="hidden" name="action" value={screen} />
        {screen !== 'reset-password' && (
          <label className="grid gap-2">
            {t.email}
            <input name="email" required type="email" maxLength={254} autoComplete="email" />
          </label>
        )}
        {(login || signup || screen === 'reset-password') && (
          <div>
            <label htmlFor="pwd">{t.password}</label>
            <div className="relative mt-2">
              <input
                className="pe-12"
                name="password"
                id="pwd"
                required
                type={shown ? 'text' : 'password'}
                minLength={login ? 1 : 12}
                maxLength={login ? 256 : 128}
                autoComplete={login ? 'current-password' : 'new-password'}
              />
              <button
                type="button"
                className="absolute end-0 top-0 p-3"
                aria-label={shown ? t.hide : t.show}
                onClick={() => show(!shown)}
              >
                <Icon size={20} />
              </button>
            </div>
            {login ? (
              <Link className="link inline-block mt-2" href="/forgot-password">
                {t.forgot}
              </Link>
            ) : (
              <p className="text-xs mt-2">{t.hint}</p>
            )}
          </div>
        )}
        {invalid && <p role="alert">{t.errors.invalid}</p>}
        <Button disabled={!enabled || busy}>{busy ? t.working : t.auth[screen][2]}</Button>
      </form>
      {(login || signup) && (
        <Link className="link block text-center" href="/magic-link">
          {t.magic}
        </Link>
      )}
      <p className="text-center">
        {login ? t.new : signup ? t.already : ''}{' '}
        <Link className="link" href={login ? '/sign-up' : '/sign-in'}>
          {login ? t.signup : t.login}
        </Link>
      </p>
    </>
  )
}
