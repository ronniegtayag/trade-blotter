import { expect, test } from '@playwright/test';

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('DeskPass123!');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'EQUITY EXECUTION BLOTTER' })).toBeVisible({
    timeout: 20_000,
  });
}

test.describe('Equity execution blotter', () => {
  test('trader signs in and reaches the live blotter', async ({ page }) => {
    await login(page, 'trader@desk.local');
    await expect(page.getByRole('button', { name: 'Book Trade' })).toBeVisible();
  });

  test('risk & compliance desk is read-only in the UI', async ({ page }) => {
    await login(page, 'risk@desk.local');
    await expect(page.getByRole('button', { name: 'Book Trade' })).toHaveCount(0);
  });

  test('multi-tab real-time sync between trader and risk viewer', async ({ browser }) => {
    const traderCtx = await browser.newContext();
    const riskCtx = await browser.newContext();
    const traderPage = await traderCtx.newPage();
    const riskPage = await riskCtx.newPage();

    await login(traderPage, 'trader@desk.local');
    await login(riskPage, 'risk@desk.local');

    const uniqueSymbol = `SYN${Date.now().toString().slice(-5)}`;
    await traderPage.getByRole('button', { name: 'Book Trade' }).click();
    await traderPage.getByLabel('Ticker Symbol').fill(uniqueSymbol);
    await traderPage.getByRole('button', { name: 'Book Execution' }).click();

    await expect(riskPage.getByText(uniqueSymbol).first()).toBeVisible({ timeout: 15_000 });
    await expect(riskPage.getByText('SSE STREAM: LIVE')).toBeVisible();

    await traderCtx.close();
    await riskCtx.close();
  });

  test('audit trail shows amended price diff with performedBy', async ({ page }) => {
    await login(page, 'trader@desk.local');

    const uniqueSymbol = `AUD${Date.now().toString().slice(-5)}`;
    await page.getByRole('button', { name: 'Book Trade' }).click();
    await page.getByLabel('Ticker Symbol').fill(uniqueSymbol);
    await page.getByLabel('Execution Price ($)').fill('150.25');
    await page.getByRole('button', { name: 'Book Execution' }).click();

    const row = page.getByRole('row').filter({ hasText: uniqueSymbol }).first();
    await expect(row).toBeVisible({ timeout: 15_000 });

    await row.getByRole('button', { name: 'Amend' }).click();
    await page.getByLabel('Execution Price ($)').fill('151.75');
    await page.getByRole('button', { name: 'Save Amendment' }).click();

    await row.getByTitle('View audit history').click();
    const drawer = page.getByText(`Audit History —`);
    await expect(drawer).toBeVisible();

    await expect(page.getByText('JSMITH').first()).toBeVisible();
    await expect(page.locator('pre').filter({ hasText: '151.75' })).toBeVisible();
    await expect(page.locator('pre').filter({ hasText: '150.25' })).toBeVisible();
  });
});