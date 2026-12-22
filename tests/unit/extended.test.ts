import { test, expect } from 'vitest'
import { calendarTime, escapeCalendar, jobInput, eventInput } from '../../src/lib/extended'
test('internal application works without external URL and rejects invalid links', () => {
  const base = {
    title: 'Design lead',
    company: '',
    description: 'Team lead',
    requirements: 'Experience',
    kind: 'full-time',
    city: 'Remote',
    policy: 'remote',
    minimum: '',
    maximum: '',
    currency: 'INR',
    external: '',
    expiry: '2099-10-10',
  }
  expect(jobInput.safeParse(base).success).toBe(true)
  for (const external of ['javascript:bad', 'https://x:y@example.test', 'bad link'])
    expect(jobInput.safeParse({ ...base, external }).success).toBe(false)
  expect(jobInput.safeParse({ ...base, maximum: '1000', minimum: '3000' }).success).toBe(false)
})
test('event locations and calendar escaping', () => {
  const base = {
    title: 'Meet',
    description: 'Welcome',
    start: '2099-10-10T12:30',
    timezone: 'Asia/Kolkata',
    duration: 60,
    location: 'physical',
    address: 'Main Street',
    link: '',
    capacity: '',
    deadline: '',
  }
  expect(eventInput.safeParse(base).success).toBe(true)
  expect(eventInput.safeParse({ ...base, location: 'hybrid' }).success).toBe(false)
  expect(calendarTime('2028-02-03T12:30:00+05:30')).toBe('20280203T070000Z')
  expect(escapeCalendar('Meet\r\nLOCATION:Other')).not.toContain('\n')
})
