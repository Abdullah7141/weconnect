import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test('visitor journey', async ({ page }) => {
  await page.goto('/')
  if (process.env.PREVIEW) {
    await page.waitForLoadState('networkidle')
    await page.screenshot({ path: process.env.PREVIEW })
  }
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Next hubs' }).click()
  await expect.poll(() => page.locator('.rail').evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  await page.getByRole('link', { name: 'Join for free' }).click()
  await page.getByLabel('Password', { exact: true }).fill('testing long phrase')
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(page.locator('#pwd')).toHaveAttribute('type', 'text')
  await page.getByText('Use a magic link').click()
  await expect(page).toHaveURL(/magic-link/)
  await page.goto('/home')
  await expect(page).toHaveURL(/sign-in/)
  await page.getByText('Forgot password?').click()
  await expect(page).toHaveURL(/forgot-password/)
})
test('mobile preview', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('dialog').getByText('Explore hubs').click()
  await page.getByRole('searchbox').fill('design')
  await page.getByRole('button', { name: 'Search hubs' }).click()
  await page.getByText('UI/UX Design').click()
  await expect(page.getByText('Community rules')).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})
test('public accessibility', async ({ page }) => {
  for (const path of ['/', '/sign-in', '/hubs']) {
    await page.goto(path)
    const scan = await new AxeBuilder({ page }).analyze()
    expect(scan.violations.filter((v) => v.impact === 'critical').map((v) => v.id)).toEqual([])
  }
})
test('reject cross-origin posts and invalid callbacks', async ({ request }) => {
  expect(
    (
      await request.post('/api/auth', {
        headers: { origin: 'https://other.test' },
        form: { action: 'sign-out' },
      })
    ).status(),
  ).toBe(403)
  expect((await request.get('/auth/callback?next=https://other.test')).url()).toContain(
    '/sign-in?error=expired',
  )
})
