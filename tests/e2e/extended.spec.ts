import { test, expect, type Page } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'
import { setup } from './setup'
test.skip(process.env.WECONNECT_DEMO !== '1', 'local demo only')
const hub = '/hubs/ui-ux-design'
async function role(page: Page, type: string) {
  await page.goto('/home')
  await page.getByText('Demo role', { exact: true }).click()
  await page.getByRole('button', { name: type, exact: true }).click()
  await expect(
    page.getByText('Current role · ' + (type === 'admin' ? 'Admin' : 'Employer')),
  ).toBeAttached()
}
test('RSVP, event calendar, search, resources and analytics', async ({ page }) => {
  await setup(page)
  await page.goto(hub + '?tab=Events')
  await page.locator('summary').filter({ hasText: 'Create event' }).click()
  const title = 'Testing meetup ' + Date.now()
  await page.getByLabel('Title', { exact: true }).fill(title)
  await page.getByLabel('Description').fill('Meet other product designers')
  await page
    .getByLabel('Start date and time')
    .fill(new Date(Date.now() + 86400000 * 5).toISOString().slice(0, 16))
  await page.getByLabel('Online meeting URL').fill('https://example.test/live')
  await page.locator('button').filter({ hasText: 'Create event' }).click()
  await page.getByRole('button', { name: 'Going', exact: true }).click()
  await expect(page.getByText('Your RSVP · going')).toBeVisible()
  const file = await page.request.get((await page.getByText('Download ICS').getAttribute('href'))!)
  expect(await file.text()).toContain('BEGIN:VEVENT')
  await page.goto('/search?q=meetup&tab=Events')
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await page.goto(hub + '?tab=Resources')
  await page.locator('summary').filter({ hasText: 'Submit resource' }).click()
  await page.getByLabel('Title', { exact: true }).fill('Design guide')
  await page.getByLabel('Description').fill('Reference')
  await page.locator('input[name=link]').fill('https://example.test/guide')
  await page.locator('button').filter({ hasText: 'Submit resource' }).click()
  await expect(page.getByText('Design guide', { exact: false }).first()).toBeVisible()
  await page.goto('/analytics')
  await expect(page.getByRole('heading', { name: 'Personal analytics' })).toBeVisible()
})
test('employer application and stage change', async ({ page, browser }) => {
  await setup(page)
  await role(page, 'employer')
  await page.goto(hub + '?tab=Jobs')
  await page.locator('summary').filter({ hasText: 'Post a job' }).click()
  const title = 'Design lead ' + Date.now()
  for (const [key, val] of Object.entries({
    title,
    description: 'Lead a team',
    company: 'Studio North',
    requirements: 'Experience',
    city: 'Remote',
    expiry: new Date(Date.now() + 86400000 * 14).toISOString().slice(0, 10),
  }))
    await page.locator('form [name="' + key + '"]').fill(val)
  await page.locator('button').filter({ hasText: 'Post a job' }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  const peer = await browser.newPage({ baseURL: process.env.APP_URL })
  try {
    await setup(peer)
    await peer.goto(page.url())
    const pdf = await PDFDocument.create()
    pdf.addPage()
    await peer
      .locator('input[type=file]')
      .setInputFiles({
        name: 'cv.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from(await pdf.save()),
      })
    await peer.getByLabel('Cover note').fill('Design portfolio')
    await peer.getByText('Submit application').click()
    await expect(peer.getByText('Application status · applied')).toBeVisible()
    await page.getByText('View applicants').click()
    await expect(page.getByText('Design portfolio')).toBeVisible()
    const file = await page.request.get(
      (await page.getByText('Download résumé').getAttribute('href'))!,
    )
    expect(file.ok()).toBeTruthy()
    await page.getByLabel('Stage', { exact: true }).selectOption('shortlisted')
    await page.getByText('Update stage').click()
    await expect(page.getByText('shortlisted · 1')).toBeVisible()
    await peer.reload()
    await expect(peer.getByText('Application status · shortlisted')).toBeVisible()
  } finally {
    await peer.close()
  }
})
test('two-way messages and moderation audit', async ({ page, browser }) => {
  await setup(page)
  const peer = await browser.newPage({ baseURL: process.env.APP_URL })
  try {
    const username = await setup(peer)
    await page.goto('/people/' + username)
    await page.getByText('Message member').click()
    await page.getByLabel('Message', { exact: true }).fill('Hello colleague')
    await page.getByText('Send message').click()
    await expect(page.getByText('Hello colleague')).toBeVisible()
    await peer.goto('/messages')
    await peer.getByText('Hello colleague').click()
    await peer.getByLabel('Message', { exact: true }).fill('Welcome back')
    await peer.getByText('Send message').click()
    await expect(peer.getByText('Welcome back')).toBeVisible()
    await page.goto(hub + '/compose')
    const title = 'Example flagged post ' + Date.now()
    await page.getByLabel('Title', { exact: true }).fill(title)
    await page.getByLabel('Message', { exact: true }).fill('Moderation test')
    await page.getByText('Publish post').click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await peer.goto(page.url())
    await peer.getByText('Report post', { exact: true }).click()
    await peer.getByText('Send report').click()
    await expect(peer.getByText('Report submitted for review.')).toBeVisible()
    await role(page, 'admin')
    await page.goto('/moderation')
    await page.getByText('remove post', { exact: true }).click()
    await expect(page.getByText('There are no open reports.')).toBeVisible()
    await page.goto('/admin')
    await expect(page.getByText(/remove_post ·/).first()).toBeVisible()
  } finally {
    await peer.close()
  }
})
