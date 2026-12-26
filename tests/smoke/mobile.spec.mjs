import { test, expect } from '@playwright/test';
import { ROUTES, trackErrors, openApp, expectNoPageOverflow } from './helpers.mjs';

test.use({ viewport: { width: 390, height: 844 } });

test('every route fits the mobile viewport without sideways page scroll', async ({ page }) => {
  const errors = trackErrors(page);
  for (const route of ROUTES) {
    await page.goto(`/#/${route.id}`);
    await expect(page.locator(route.page)).toBeVisible();
    await expectNoPageOverflow(page);
  }
  await openApp(page, 'overview');
  await expect(page.locator('.chart-swipe-hint')).toBeVisible();
  expect(errors).toEqual([]);
});

test('mobile nav reaches the research brief and only the active goal shows a check', async ({ page }) => {
  await openApp(page, 'overview');
  const briefLink = page.locator('.main-nav a[href="#/brief"]');
  await briefLink.click();
  await expect(page.locator('.page-brief')).toBeVisible();
  await expect(page).toHaveTitle('Research brief · Signal');

  await page.goto('/#/advisor');
  await expect(page.locator('.pick-card h2')).toHaveText('Matomo');
  await expect(page.locator('.goal-option.is-active')).toHaveCount(1);
  await expect(page.locator('.goal-option.is-active .goal-check')).toBeVisible();
  await expect(page.locator('.goal-option:not(.is-active) .goal-check').first()).toBeHidden();

  await page.locator('.goal-option').filter({ hasText: 'Simple, private traffic stats' }).click();
  await expect(page.locator('.goal-option.is-active')).toHaveCount(1);
  await expect(page.locator('.goal-option.is-active')).toContainText('Simple, private traffic stats');
  await expect(page.locator('.goal-option.is-active .goal-check')).toBeVisible();
  await expect(page.locator('.pick-card h2')).not.toHaveText('Matomo');
  await expectNoPageOverflow(page);
});

test('compare table scrolls inside its card on mobile', async ({ page }) => {
  await openApp(page, 'compare');
  await expect(page.locator('.compare-swipe-hint')).toBeVisible();
  const scroller = page.locator('.compare-scroll');
  await expect(scroller).toBeVisible();
  const metrics = await scroller.evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
  expect(metrics.scrollWidth).toBeGreaterThan(metrics.clientWidth);
  const gap = await page.evaluate(() => {
    const note = document.querySelector('.compare-foot p').getBoundingClientRect();
    const button = document.querySelector('.compare-foot .btn').getBoundingClientRect();
    return button.top - note.bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThanOrEqual(24);
  await expectNoPageOverflow(page);
});

test('the active nav tab is fully visible for every menu route on mobile', async ({ page }) => {
  for (const route of ROUTES.filter((item) => item.nav !== false)) {
    await page.goto(`/#/${route.id}`);
    await expect(page.locator(route.page)).toBeVisible();
    const visible = await page.evaluate(() => {
      const nav = document.querySelector('.main-nav').getBoundingClientRect();
      const active = document.querySelector('.main-nav a.is-active').getBoundingClientRect();
      return active.left >= nav.left - 1 && active.right <= nav.right + 1;
    });
    expect(visible, `${route.id} active tab must be fully visible`).toBe(true);
  }
});
