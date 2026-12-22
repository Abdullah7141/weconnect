import { expect, type Page } from '@playwright/test'
export async function setup(page: Page) {
  const name = 'member' + Date.now()
  await page.goto('/hubs')
  await page.getByText('Try demo').click()
  await page.getByLabel('Display name').fill('Casey Doe')
  await page.getByLabel(/Username/).fill(name)
  await page.getByLabel('Role or title').fill('Designer')
  await page.getByText('Continue', { exact: true }).click()
  await page.getByLabel('Industry').fill('Design')
  await page.getByText('Continue', { exact: true }).click()
  await page.getByPlaceholder('Press Enter to add a skill').fill('Research')
  await page.getByPlaceholder('Press Enter to add a skill').press('Enter')
  await page.getByText('Continue', { exact: true }).click()
  await page.getByLabel('Make my profile public').check()
  await page.getByText('Finish setup').click()
  await expect(page.getByRole('heading', { name: 'Suggested hubs' })).toBeVisible()
  await page.getByRole('heading', { name: 'UI/UX Design' }).click()
  await page.getByText('Join hub', { exact: true }).click()
  await expect(page.getByText('Create post')).toBeVisible()
  return name
}
