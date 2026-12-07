import { expect, test } from '@playwright/test'

for (const path of ['/tasks', '/dashboard', '/activity']) {
  test(`redirects signed-out visitors from ${path}`, async ({ page }) => {
    await page.goto(path)
    await expect(page).toHaveURL(/\/login$/)
  })
}

test('opens protected pages in a demo session', async ({ page }) => {
  await page.goto('/register')
  await expect(page.getByRole('heading', { name: 'Register' })).toBeVisible()
  await page.getByRole('link', { name: 'Log in' }).click()
  await page.getByRole('button', { name: 'Start demo session' }).click()
  await expect(page.getByText('Signed in as Demo Member')).toBeVisible()
  for (const name of ['Dashboard', 'Activity']) {
    await page.getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { name })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/login$/)
})

test('previews, creates, completes, and filters a task', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Start demo session' }).click()
  await expect(page.getByLabel('Title')).toBeHidden()
  await page.getByRole('button', { name: 'New task' }).click()
  await page.getByLabel('Title').fill('Review API routes')
  await expect(page.getByText('Preview: Review API routes')).toBeVisible()
  await page.getByLabel('Assignee').fill('Morgan')
  await page.getByLabel('Priority').selectOption('high')
  await page.getByRole('button', { name: 'Add task' }).click()

  const card = page.getByRole('article').filter({ hasText: 'Review API routes' })
  await expect(card).toContainText('Morgan')
  await expect(card).toContainText('high')
  await expect(card).toContainText('Pending')
  await card.getByRole('button', { name: 'Mark Complete' }).click()
  await expect(card.getByText('Completed', { exact: true })).toBeVisible()
  await expect(card.getByRole('button', { name: 'Mark Complete' })).toHaveCount(0)
  await page.getByLabel('Filter by status').selectOption('pending')
  await expect(card).toHaveCount(0)
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await page.getByRole('link', { name: 'Tasks', exact: true }).click()
  await expect(card.getByText('Completed', { exact: true })).toBeVisible()
})
