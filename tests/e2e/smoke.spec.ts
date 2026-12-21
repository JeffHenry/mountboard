import { expect, test } from '@playwright/test';

test('home page shows the MountBoard heading', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'MountBoard' })).toBeVisible();
});
