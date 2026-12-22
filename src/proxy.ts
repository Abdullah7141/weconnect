import { NextRequest, NextResponse } from 'next/server'
import { client } from '@/server/supabase'
import { configured, cookiePolicy, secure } from '@/server/config'
export async function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const dev = process.env.NODE_ENV === 'development'
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'" + (dev ? " 'unsafe-eval'" : ''),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: " + (configured ? new URL(process.env.SUPABASE_URL!).origin : ''),
    "font-src 'self'",
    "connect-src 'self'" + (dev ? ' ws:' : ''),
    "frame-ancestors 'none'",
    "form-action 'self' https://accounts.google.com " +
      (configured ? new URL(process.env.SUPABASE_URL!).origin : ''),
    "base-uri 'self'",
    "object-src 'none'",
  ].join('; ')
  const h = new Headers(req.headers)
  h.set('content-security-policy', csp)
  h.set('x-nonce', nonce)
  const changes = new NextResponse()
  if (
    configured &&
    req.cookies
      .getAll()
      .some(
        (c) =>
          c.name.startsWith('sb-') &&
          c.name.includes('-auth-token') &&
          !c.name.includes('verifier'),
      )
  ) {
    const supabase = client({
      getAll: () => req.cookies.getAll(),
      setAll(list) {
        for (const { name, value, options } of list) {
          req.cookies.set(name, value)
          changes.cookies.set(name, value, { ...options, ...cookiePolicy })
        }
      },
    })
    await supabase.auth.getUser()
    h.set('cookie', req.cookies.toString())
  }
  const response = NextResponse.next({ request: { headers: h } })
  for (const c of changes.cookies.getAll()) response.cookies.set(c)
  response.headers.set('Content-Security-Policy', csp)
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Cache-Control', 'private, no-store')
  if (secure) response.headers.set('Strict-Transport-Security', 'max-age=31536000')
  return response
}
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|community.png|icon.svg).*)'],
}
