import { test, expect } from '@playwright/test';
import { trackErrors, openApp } from './helpers.mjs';

test('profile, weights, compare set, and plan tool survive a full reload', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page, 'advisor');
  await page.locator('.goal-option').filter({ hasText: 'Product & event analytics' }).click();
  await page.locator('[data-action="set-field"][data-field="volume"][data-value="10000000"]').click();
  await expect(page.locator('.pick-card h2')).toHaveText('Mixpanel');

  await page.locator('.main-nav a[href="#/lab"]').click();
  await page.locator('#weight-privacy').fill('50');
  await expect(page.locator('#weight-privacy')).toHaveValue('50');
  const privacyShare = await page.locator('[data-share="privacy"]').textContent();
  await page.locator('.main-nav a[href="#/advisor"]').click();
  const topWithWeights = (await page.locator('.pick-card h2').textContent())?.trim();
  expect(topWithWeights).not.toBe('Mixpanel');

  await page.locator('.main-nav a[href="#/compare"]').click();
  await page.locator('.tool-chip[data-tool="piwikpro"]').click();
  await page.locator('.tool-chip[data-tool="hotjar"]').click();
  await expect(page.locator('.compare-tool-name')).toHaveText([
    'Google Analytics 4',
    'Matomo',
    'Hotjar (Contentsquare)',
  ]);

  await page.locator('.main-nav a[href="#/rollout"]').click();
  await page.locator('#plan-tool-select').selectOption('snowplow');
  await expect(page.locator('.plan-summary h2')).toContainText('Snowplow');

  await page.reload();
  await expect(page.locator('.page-rollout')).toBeVisible();
  await expect(page.locator('.plan-summary h2')).toContainText('Snowplow');

  await page.locator('.main-nav a[href="#/advisor"]').click();
  await expect(page.locator('.goal-option.is-active')).toContainText('Product & event analytics');
  await expect(page.locator('#volume')).toHaveValue('10000000');
  await expect(page.locator('.pick-card h2')).toHaveText(topWithWeights);

  await page.locator('.main-nav a[href="#/lab"]').click();
  await expect(page.locator('#weight-privacy')).toHaveValue('50');
  await expect(page.locator('[data-share="privacy"]')).toHaveText(privacyShare);

  await page.locator('.main-nav a[href="#/compare"]').click();
  await expect(page.locator('.compare-tool-name')).toHaveText([
    'Google Analytics 4',
    'Matomo',
    'Hotjar (Contentsquare)',
  ]);
  expect(errors).toEqual([]);
});

test('reset-all clears profile, weights, compare set, plan tool, and saved scenarios', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page, 'advisor');
  await page.locator('.goal-option').filter({ hasText: 'Product & event analytics' }).click();
  await page.locator('[data-action="set-field"][data-field="volume"][data-value="10000000"]').click();
  await expect(page.locator('.pick-card h2')).toHaveText('Mixpanel');
  await page.locator('#scenario-name').fill('Now');
  await page.locator('#scenario-form button[type="submit"]').click();
  await expect(page.locator('.scenario-name')).toHaveText(['Now']);

  await page.locator('.main-nav a[href="#/lab"]').click();
  await page.locator('#weight-privacy').fill('50');
  await expect(page.locator('#weight-privacy')).toHaveValue('50');

  await page.locator('.main-nav a[href="#/compare"]').click();
  await page.locator('.tool-chip[data-tool="piwikpro"]').click();
  await expect(page.locator('.compare-tool-name')).toHaveText(['Google Analytics 4', 'Matomo']);

  await page.locator('.main-nav a[href="#/rollout"]').click();
  await page.locator('#plan-tool-select').selectOption('snowplow');
  await expect(page.locator('.plan-summary h2')).toContainText('Snowplow');
  expect(await page.evaluate(() => localStorage.getItem('signal-analytics-advisor-v1'))).not.toBeNull();

  await page.locator('[data-action="reset-all"]').click();
  await expect(page.locator('#toast')).toContainText('All saved data cleared');
  await expect(page.locator('.plan-summary h2')).toContainText('Matomo');
  await expect(page.locator('#plan-tool-select')).toHaveValue('matomo');
  expect(await page.evaluate(() => localStorage.getItem('signal-analytics-advisor-v1'))).toBeNull();

  await page.locator('.main-nav a[href="#/advisor"]').click();
  await expect(page.locator('.goal-option.is-active')).toContainText('Web & marketing analytics');
  await expect(page.locator('#volume')).toHaveValue('250000');
  await expect(page.locator('.pick-card h2')).toHaveText('Matomo');
  await expect(page.locator('.scenario-name')).toHaveCount(0);
  await expect(page.locator('.scenario-empty')).toBeVisible();

  await page.locator('.main-nav a[href="#/lab"]').click();
  await expect(page.locator('#weight-privacy')).toHaveValue('22');
  await page.locator('.main-nav a[href="#/compare"]').click();
  await expect(page.locator('.compare-tool-name')).toHaveText(['Google Analytics 4', 'Matomo', 'Piwik PRO']);

  await page.reload();
  await expect(page.locator('.compare-tool-name')).toHaveText(['Google Analytics 4', 'Matomo', 'Piwik PRO']);
  await page.locator('.main-nav a[href="#/advisor"]').click();
  await expect(page.locator('.pick-card h2')).toHaveText('Matomo');
  await expect(page.locator('.scenario-empty')).toBeVisible();
  expect(errors).toEqual([]);
});
