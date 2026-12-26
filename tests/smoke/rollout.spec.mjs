import { test, expect } from '@playwright/test';
import { trackErrors, openApp } from './helpers.mjs';

test('rollout plan shows five phases and switches plan tool', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page, 'rollout');
  await expect(page.locator('.plan-summary h2')).toContainText('Matomo');
  await expect(page.locator('.rollout-top-meta')).toContainText('Eligible');
  await expect(page.locator('.phase-item')).toHaveCount(5);
  await expect(page.locator('.risk-card').first()).toBeVisible();

  await page.locator('#plan-tool-select').selectOption('snowplow');
  await expect(page.locator('.plan-summary h2')).toContainText('Snowplow');
  await expect(page.locator('.rollout-top-meta')).toContainText('Quote required');
  await expect(page.locator('.notice')).toContainText('request a written quote');
  await expect(page.locator('.phase-item')).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('print button calls print, and print styles hide page chrome on the plan and the brief', async ({ page }) => {
  await openApp(page, 'rollout');
  await page.evaluate(() => {
    window.__printCalls = 0;
    window.print = () => {
      window.__printCalls += 1;
    };
  });
  await page.locator('[data-action="print"]').click();
  expect(await page.evaluate(() => window.__printCalls)).toBe(1);

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.site-header')).toBeHidden();
  await expect(page.locator('.rollout-head-actions')).toBeHidden();
  await expect(page.locator('.plan-summary')).toBeVisible();
  await expect(page.locator('.phase-item').first()).toBeVisible();

  await openApp(page, 'brief');
  await expect(page.locator('.site-header')).toBeHidden();
  await expect(page.locator('.page-brief')).toBeVisible();
  await expect(page.locator('.verdict-card').first()).toBeVisible();
  await expect(page.locator('.sources-card')).toBeVisible();
});
