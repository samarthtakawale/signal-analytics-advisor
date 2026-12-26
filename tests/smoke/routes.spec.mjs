import { test, expect } from '@playwright/test';
import { ROUTES, trackErrors, openApp } from './helpers.mjs';

test('every route renders its screen and title, with the right navigation state', async ({ page }) => {
  const errors = trackErrors(page);
  for (const route of ROUTES) {
    await page.goto(`/#/${route.id}`);
    await expect(page.locator(route.page)).toBeVisible();
    await expect(page).toHaveTitle(route.title);
    if (route.nav === false) {
      await expect(page.locator(`.site-footer a[href="#/${route.id}"]`)).toBeVisible();
    } else {
      const navLink = page.locator(`.main-nav a[href="#/${route.id}"]`);
      await expect(navLink).toHaveAttribute('aria-current', 'page');
      await expect(navLink).toHaveClass(/is-active/);
    }
  }
  expect(errors).toEqual([]);
});

test('header nav reaches every route and the brand returns to the overview', async ({ page }) => {
  await openApp(page);
  for (const route of ROUTES.filter((item) => item.nav !== false).slice(1)) {
    await page.locator(`.main-nav a[href="#/${route.id}"]`).click();
    await expect(page.locator(route.page)).toBeVisible();
    await expect(page).toHaveTitle(route.title);
  }
  await page.locator('.site-header .brand').click();
  await expect(page.locator('.page-overview')).toBeVisible();
});

test('an unknown hash falls back to the overview', async ({ page }) => {
  await page.goto('/#/not-a-route');
  await expect(page.locator('.page-overview')).toBeVisible();
  await expect(page).toHaveTitle('Analytics Stack Advisor · Signal');
});

test('header export downloads a Markdown decision brief', async ({ page }) => {
  await openApp(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.export-btn').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^signal-analytics-brief-\d{4}-\d{2}-\d{2}\.md$/);
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString('utf8');
  expect(text).toContain('# Analytics Stack Decision Brief');
  expect(text).toContain('### Best fit: Matomo — 90/100');
  expect(text).toContain('## 4. Rollout plan — Matomo');
  expect(text).toContain('**Data reviewed:** 24 December 2026 · next review 24 March 2027');
  await expect(page.locator('#toast')).toContainText('downloaded as Markdown');
});
