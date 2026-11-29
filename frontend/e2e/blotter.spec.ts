import { expect, test } from '@playwright/test';

test.describe('Equity execution blotter', () => {
  test('trader signs in and reaches the live blotter', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('trader@desk.local');
    await page.getByLabel('Password').fill('DeskPass123!');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { name: 'EQUITY EXECUTION BLOTTER' })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole('button', { name: 'Book Trade' })).toBeVisible();
  });

  test('risk & compliance desk is read-only in the UI', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('risk@desk.local');
    await page.getByLabel('Password').fill('DeskPass123!');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { name: 'EQUITY EXECUTION BLOTTER' })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole('button', { name: 'Book Trade' })).toHaveCount(0);
  });
});