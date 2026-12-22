import { NextRequest, NextResponse } from 'next/server'
import { configured, site, cookiePolicy } from '@/server/config'
import { authClient } from '@/server/supabase'
import { allowed, digest } from '@/server/limits'
import { z } from 'zod'
export async function GET(request: NextRequest) {
  const fail = () => NextResponse.redirect(new URL('/sign-in?error=expired', site))
  const code = z.string().min(8).max(2048).safeParse(request.nextUrl.searchParams.get('code'))
  if (!configured || !code.success) return fail()
  try {
    if (!(await allowed())) return fail()
    const { auth } = await authClient()
    const { data, error } = await auth.exchangeCodeForSession(code.data)
    if (error || !data.user) return fail()
    const recovery = 'redirectType' in data && data.redirectType === 'recovery'
    const response = NextResponse.redirect(new URL(recovery ? '/reset-password' : '/home', site))
    if (recovery)
      response.cookies.set('wc-recovery', digest('recovery:' + data.user.id), {
        ...cookiePolicy,
        maxAge: 600,
      })
    return response
  } catch {
    console.warn('auth_callback_failure')
    return fail()
  }
}
