import { test, expect } from '@playwright/test';
import { trackErrors, openApp } from './helpers.mjs';

test('state changes update the URL hash and a shared link restores them in a clean browser', async ({ page, browser }) => {
  const errors = trackErrors(page);
  await openApp(page, 'advisor');
  await page.locator('.goal-option').filter({ hasText: 'Product & event analytics' }).click();
  await page.locator('[data-action="set-field"][data-field="volume"][data-value="10000000"]').click();
  await expect(page.locator('.pick-card h2')).toHaveText('Mixpanel');

  await page.locator('.main-nav a[href="#/lab"]').click();
  await page.locator('#weight-privacy').fill('50');
  await expect(page.locator('#weight-privacy')).toHaveValue('50');
  const privacyShare = await page.locator('[data-share="privacy"]').textContent();

  await page.locator('.main-nav a[href="#/compare"]').click();
  await page.locator('[data-action="clear-compare"]').click();
  await page.locator('.tool-chip[data-tool="snowplow"]').click();
  await page.locator('.tool-chip[data-tool="hotjar"]').click();
  await expect(page.locator('.compare-tool-name')).toHaveText(['Snowplow', 'Hotjar (Contentsquare)']);

  await page.locator('.main-nav a[href="#/rollout"]').click();
  await page.locator('#plan-tool-select').selectOption('snowplow');
  await expect(page.locator('.plan-summary h2')).toContainText('Snowplow');

  const sharedUrl = page.url();
  const hash = new URL(sharedUrl).hash;
  expect(hash).toContain('#/rollout?');
  expect(hash).toContain('goal=product');
  expect(hash).toContain('volume=10000000');
  expect(hash).toContain('weights=');
  expect(hash).toContain('compare=snowplow,hotjar');
  expect(hash).toContain('plan=snowplow');

  const colleague = await browser.newContext();
  const colleaguePage = await colleague.newPage();
  const colleagueErrors = trackErrors(colleaguePage);
  await colleaguePage.goto(sharedUrl);
  await expect(colleaguePage.locator('.page-rollout')).toBeVisible();
  await expect(colleaguePage.locator('.plan-summary h2')).toContainText('Snowplow');
  await expect(colleaguePage.locator('#plan-tool-select')).toHaveValue('snowplow');

  await colleaguePage.locator('.main-nav a[href="#/advisor"]').click();
  await expect(colleaguePage.locator('.goal-option.is-active')).toContainText('Product & event analytics');
  await expect(colleaguePage.locator('#volume')).toHaveValue('10000000');

  await colleaguePage.locator('.main-nav a[href="#/lab"]').click();
  await expect(colleaguePage.locator('#weight-privacy')).toHaveValue('50');
  await expect(colleaguePage.locator('[data-share="privacy"]')).toHaveText(privacyShare);

  await colleaguePage.locator('.main-nav a[href="#/compare"]').click();
  await expect(colleaguePage.locator('.compare-tool-name')).toHaveText(['Snowplow', 'Hotjar (Contentsquare)']);
  expect(colleagueErrors).toEqual([]);
  await colleague.close();
  expect(errors).toEqual([]);
});

test('invalid share parameters are cleaned and fall back to safe values', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto(
    '/#/advisor?goal=moon&volume=abc&budget=-500&org=nope&deployment=moon&must=hipaa,bogus&weights=garbage&compare=ga4,notatool,ga4,hotjar,matomo,piwikpro&plan=nope&cur=inr',
  );
  await expect(page.locator('.page-advisor')).toBeVisible();
  await expect(page.locator('input[name="goal"]:checked')).toHaveValue('traffic');
  await expect(page.locator('#volume')).toHaveValue('250000');
  await expect(page.locator('#budget')).toHaveValue('0');
  await expect(page.locator('input[name="org"]:checked')).toHaveValue('mid');
  await expect(page.locator('input[name="deployment"]:checked')).toHaveValue('any');
  await expect(page.locator('input[name="mustHaves"]:checked')).toHaveCount(1);
  await expect(page.locator('input[name="mustHaves"]:checked')).toHaveValue('hipaa');
  await expect(page.locator('#advisor-results')).toContainText('3 tools in contention');
  await expect(page.locator('.pick-card h2')).toHaveText('Piwik PRO');

  const hash = new URL(page.url()).hash;
  expect(hash).toContain('goal=traffic');
  expect(hash).toContain('budget=0');
  expect(hash).toContain('cur=inr');
  expect(hash).toContain('must=hipaa');
  expect(hash).toContain('compare=ga4,hotjar,matomo');
  expect(hash).not.toContain('weights=');
  expect(hash).not.toContain('plan=');
  for (const bad of ['moon', 'nope', 'garbage', 'notatool', 'bogus']) {
    expect(hash).not.toContain(bad);
  }

  await page.locator('.main-nav a[href="#/lab"]').click();
  await expect(page.locator('[data-share="privacy"]')).toHaveText('22%');

  await page.locator('.main-nav a[href="#/compare"]').click();
  await expect(page.locator('.compare-tool-name')).toHaveText([
    'Google Analytics 4',
    'Hotjar (Contentsquare)',
    'Matomo',
  ]);

  await page.locator('.main-nav a[href="#/rollout"]').click();
  await expect(page.locator('.plan-summary h2')).toContainText('Piwik PRO');
  expect(errors).toEqual([]);
});
