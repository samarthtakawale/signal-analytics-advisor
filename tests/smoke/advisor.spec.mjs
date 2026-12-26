import { test, expect } from '@playwright/test';
import { trackErrors, openApp } from './helpers.mjs';

const switchRow = (page, text) => page.locator('.switch-row').filter({ hasText: text });
const segment = (page, text) => page.locator('.segment-card').filter({ hasText: text });

test('default profile shows Matomo at 90 with ten eligible tools', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page, 'advisor');
  const results = page.locator('#advisor-results');
  await expect(results).toContainText('10 tools in contention');
  await expect(results).toContainText('10 eligible · 0 excluded');
  await expect(page.locator('.pick-card h2')).toHaveText('Matomo');
  await expect(page.locator('.pick-card .score-ring')).toContainText('90');
  await expect(page.locator('.alt-card')).toHaveCount(2);
  await expect(page.locator('.alt-card h3').first()).toContainText('Fathom');
  expect(errors).toEqual([]);
});

test('hard constraints filter first, and an impossible stack can be relaxed', async ({ page }) => {
  await openApp(page, 'advisor');
  await switchRow(page, 'HIPAA / BAA').click();
  await expect(page.locator('#advisor-results')).toContainText('3 tools in contention');
  await expect(page.locator('.pick-card h2')).toHaveText('Piwik PRO');

  await switchRow(page, 'EU data residency').click();
  await switchRow(page, 'Cookieless operation').click();
  await segment(page, 'Self-host option').click();
  await expect(page.locator('#advisor-results')).toContainText('No eligible tools');
  await expect(page.locator('.empty-pick h3')).toHaveText('No tool clears every must-have.');
  await expect(page.locator('.empty-actions button')).toHaveCount(4);

  await page.locator('[data-action="relax-constraint"][data-kind="cookieless"]').click();
  await expect(page.locator('#advisor-results')).toContainText('1 tool in contention');
  await expect(page.locator('.pick-card h2')).toHaveText('Piwik PRO');
  await expect(page.locator('.switch-row.is-on')).toHaveCount(2);
});

test('goal and volume changes re-rank the shortlist and typed input is clamped', async ({ page }) => {
  await openApp(page, 'advisor');
  await page.locator('.goal-option').filter({ hasText: 'Product & event analytics' }).click();
  await page.locator('[data-action="set-field"][data-field="volume"][data-value="10000000"]').click();
  await expect(page.locator('.goal-option.is-active')).toContainText('Product & event analytics');
  await expect(page.locator('#volume')).toHaveValue('10000000');
  await expect(page.locator('.pick-card h2')).toHaveText('Mixpanel');
  await expect(page.locator('.pick-card')).toContainText('Over budget');

  await page.locator('#volume').fill('500');
  await page.locator('#volume').press('Tab');
  await expect(page.locator('#volume')).toHaveValue('1000');

  await page.locator('[data-action="reset-profile"]').first().click();
  await expect(page.locator('.pick-card h2')).toHaveText('Matomo');
  await expect(page.locator('#budget')).toHaveValue('450000');
});
