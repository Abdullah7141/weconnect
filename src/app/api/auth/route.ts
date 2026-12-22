import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { site, configured, demo, cookiePolicy } from '@/server/config'
import { authClient } from '@/server/supabase'
import { allowed, digest } from '@/server/limits'
import { authInput } from '@/lib/auth'
export async function POST(req: NextRequest) {
  const go = (path: string) => NextResponse.redirect(new URL(path, site), 303)
  if (
    req.headers.get('origin') !== site.origin ||
    req.headers.get('sec-fetch-site') === 'cross-site'
  ) {
    console.warn('auth_origin_denied')
    return new Response(null, { status: 403 })
  }
  if (
    !req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded') ||
    Number(req.headers.get('content-length') ?? Infinity) > 8192
  )
    return new Response(null, { status: 413 })
  const parsed = authInput.safeParse(Object.fromEntries(await req.formData()))
  if (!parsed.success) return go('/sign-in?error=invalid')
  const input = parsed.data
  const screen = input.action === 'google' || input.action === 'sign-out' ? 'sign-in' : input.action
  const fail = (reason: string) => go('/' + screen + '?error=' + reason)
  if (demo && input.action === 'sign-out') {
    ;(await cookies()).delete('wc-demo')
    return go('/')
  }
  if (!configured) return fail('setup')
  try {
    if (input.action !== 'sign-out' && !(await allowed('email' in input ? input.email : undefined)))
      return fail('limit')
    const { auth } = await authClient()
    const callback = new URL('/auth/callback', site).href
    const jar = await cookies()
    switch (input.action) {
      case 'google': {
        const { data, error } = await auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: callback, skipBrowserRedirect: true },
        })
        if (error || !data.url) return fail('provider')
        return NextResponse.redirect(data.url, 303)
      }
      case 'sign-in': {
        const { error } = await auth.signInWithPassword({
          email: input.email,
          password: input.password,
        })
        if (error) {
          console.warn('auth_login_failed', digest(input.email))
          return fail(error.code === 'email_not_confirmed' ? 'unverified' : 'credentials')
        }
        return go('/home')
      }
      case 'sign-out': {
        const { error } = await auth.signOut({ scope: 'local' })
        if (error) return fail('provider')
        jar.delete('wc-recovery')
        return go('/')
      }
      case 'sign-up': {
        const { data, error } = await auth.signUp({
          email: input.email,
          password: input.password,
          options: { emailRedirectTo: callback },
        })
        if (error && error.code !== 'user_already_exists') return fail('provider')
        if (data.session) return go('/home')
        return go('/verify?sent=yes')
      }
      case 'verify': {
        const { error } = await auth.resend({
          type: 'signup',
          email: input.email,
          options: { emailRedirectTo: callback },
        })
        if (error) console.warn('resend_failed', error.code)
        break
      }
      case 'magic-link': {
        const { error } = await auth.signInWithOtp({
          email: input.email,
          options: { emailRedirectTo: callback, shouldCreateUser: true },
        })
        if (error) return fail('provider')
        break
      }
      case 'forgot-password': {
        const { error } = await auth.resetPasswordForEmail(input.email, { redirectTo: callback })
        if (error) console.warn('reset_request_failed', error.code)
        break
      }
      case 'reset-password': {
        const {
          data: { user },
        } = await auth.getUser()
        if (!user || jar.get('wc-recovery')?.value !== digest('recovery:' + user.id))
          return go('/forgot-password?error=expired')
        const { error } = await auth.updateUser({ password: input.password })
        if (error) return fail('password')
        jar.set('wc-recovery', '', { ...cookiePolicy, maxAge: 0 })
        await auth.signOut()
        return go('/sign-in?changed=yes')
      }
    }
    return go('/' + screen + '?sent=yes')
  } catch {
    console.error('auth_service_unavailable')
    return fail('provider')
  }
}
