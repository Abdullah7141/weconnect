import { test, expect } from 'vitest'
import { authInput } from '../../src/lib/auth'
test('signup validates length and normalizes email', () => {
  const input = { action: 'sign-up', email: ' Someone@example.test ', password: 'test long phrase' }
  expect(authInput.parse(input)).toEqual({ ...input, email: 'someone@example.test' })
  expect(authInput.safeParse({ ...input, password: '123' }).success).toBe(false)
})
test('reject malformed account actions', () => {
  for (const data of [
    { action: 'admin' },
    { action: 'magic-link', email: 'a' },
    { action: 'reset-password', password: 'x' },
  ])
    expect(authInput.safeParse(data).success).toBe(false)
})
