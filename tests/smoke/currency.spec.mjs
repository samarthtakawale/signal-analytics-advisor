import { test, expect } from '@playwright/test';
import { trackErrors } from './helpers.mjs';

const STORAGE_KEY = 'signal-analytics-advisor-v1';

test('a legacy share link resets its unmarked budget and writes the INR marker', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/#/advisor?goal=product&volume=10000000&budget=5000');
  await expect(page.locator('.page-advisor')).toBeVisible();
  await expect(page.locator('#toast')).toContainText('before currency labels');
  await expect(page.locator('#budget')).toHaveValue('450000');
  await expect(page.locator('.goal-option.is-active')).toContainText('Product & event analytics');
  await expect(page.locator('#volume')).toHaveValue('10000000');
  await expect.poll(() => new URL(page.url()).hash).toContain('cur=inr');
  const hash = new URL(page.url()).hash;
  expect(hash).toContain('budget=450000');
  expect(errors).toEqual([]);
});

test('legacy saved browser data resets budgets and keeps other settings', async ({ page }) => {
  const errors = trackErrors(page);
  await page.addInitScript((key) => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(
      key,
      JSON.stringify({
        profile: {
          goal: 'product',
          volume: 10000000,
          budget: 25000,
          org: 'startup',
          deployment: 'cloud',
          mustHaves: { hipaa: false, euResidency: false, cookieless: false },
        },
        weights: null,
        compare: ['ga4', 'hotjar'],
        planTool: 'snowplow',
        scenarios: [
          {
            id: 'old',
            name: 'Old plan',
            profile: {
              goal: 'traffic',
              volume: 250000,
              budget: 5000,
              org: 'mid',
              deployment: 'any',
              mustHaves: { hipaa: false, euResidency: false, cookieless: false },
            },
            weights: null,
          },
        ],
      }),
    );
  }, STORAGE_KEY);
  await page.goto('/#/advisor');
  await expect(page.locator('.page-advisor')).toBeVisible();
  await expect(page.locator('#toast')).toContainText('before currency labels');
  await expect(page.locator('#budget')).toHaveValue('450000');
  await expect(page.locator('.goal-option.is-active')).toContainText('Product & event analytics');
  await expect(page.locator('#volume')).toHaveValue('10000000');
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), STORAGE_KEY);
  expect(saved.currency).toBe('INR');
  expect(saved.profile.budget).toBe(450000);
  expect(saved.scenarios[0].profile.budget).toBe(450000);
  expect(saved.planTool).toBe('snowplow');
  expect(errors).toEqual([]);
});

test('a live rate updates prices, budget presets, and labels without code changes', async ({ browser }) => {
  let requests = 0;
  // No pinned rate or cached value in this context, so the app must fetch live.
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  await context.route('https://open.er-api.com/v6/latest/USD', (route) => {
    requests += 1;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        result: 'success',
        rates: { INR: 100 },
        time_last_update_utc: 'Sat, 26 Dec 2026 00:02:31 +0000',
      }),
    });
  });
  const page = await context.newPage();
  const errors = trackErrors(page);
  await page.goto('http://127.0.0.1:4173/#/advisor');
  await expect(page.locator('.page-advisor')).toBeVisible();
  await expect(page.locator('.footer-col-wide')).toContainText('live rate ₹100 = $1 (ExchangeRate-API, updated 26 Dec 2026)');
  await expect(page.locator('.alt-card').first()).toContainText('₹45,000/yr');
  await expect(page.locator('#budget-help')).toContainText('live rate ₹100 = $1');
  // On a first visit, the default budget follows the live rate.
  await expect(page.locator('#budget')).toHaveValue('500000');
  await expect.poll(() => new URL(page.url()).hash).toContain('budget=500000');
  await expect(page.locator('.quick-chip[data-field="budget"][data-value="500000"]')).toHaveText('₹5L');

  // A second page in the same browser uses the 1-hour cache without a new request.
  const cachedPage = await context.newPage();
  await cachedPage.goto('http://127.0.0.1:4173/#/advisor');
  await expect(cachedPage.locator('.footer-col-wide')).toContainText('live rate ₹100 = $1');
  await expect(cachedPage.locator('.alt-card').first()).toContainText('₹45,000/yr');
  await expect(cachedPage.locator('#budget')).toHaveValue('500000');
  expect(requests).toBe(1);
  expect(errors).toEqual([]);
  await context.close();
});

test('a typed or saved budget is kept when the live rate arrives', async ({ browser }) => {
  const liveRateReply = (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        result: 'success',
        rates: { INR: 100 },
        time_last_update_utc: 'Sat, 26 Dec 2026 00:02:31 +0000',
      }),
    });

  const savedContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  await savedContext.route('https://open.er-api.com/v6/latest/USD', liveRateReply);
  await savedContext.addInitScript((key) => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(
      key,
      JSON.stringify({
        currency: 'INR',
        profile: {
          goal: 'traffic',
          volume: 250000,
          budget: 450000,
          org: 'mid',
          deployment: 'any',
          mustHaves: { hipaa: false, euResidency: false, cookieless: false },
        },
        weights: null,
        compare: ['ga4', 'matomo', 'piwikpro'],
        planTool: null,
        scenarios: [],
      }),
    );
  }, STORAGE_KEY);
  const savedPage = await savedContext.newPage();
  const savedErrors = trackErrors(savedPage);
  await savedPage.goto('http://127.0.0.1:4173/#/advisor');
  await expect(savedPage.locator('.footer-col-wide')).toContainText('live rate ₹100 = $1');
  await expect(savedPage.locator('.alt-card').first()).toContainText('₹45,000/yr');
  await expect(savedPage.locator('#budget')).toHaveValue('450000');
  expect(new URL(savedPage.url()).hash).toContain('budget=450000');
  expect(savedErrors).toEqual([]);
  await savedContext.close();

  const typedContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  let releaseRate;
  const rateGate = new Promise((resolve) => {
    releaseRate = resolve;
  });
  await typedContext.route('https://open.er-api.com/v6/latest/USD', async (route) => {
    await rateGate;
    await liveRateReply(route);
  });
  const typedPage = await typedContext.newPage();
  const typedErrors = trackErrors(typedPage);
  await typedPage.goto('http://127.0.0.1:4173/#/advisor');
  await expect(typedPage.locator('.page-advisor')).toBeVisible();
  await expect(typedPage.locator('#budget')).toHaveValue('450000');
  await typedPage.locator('#budget').fill('325000');
  await expect(typedPage.locator('#budget')).toHaveValue('325000');
  releaseRate();
  await expect(typedPage.locator('.footer-col-wide')).toContainText('live rate ₹100 = $1');
  await expect(typedPage.locator('.alt-card').first()).toContainText('₹45,000/yr');
  await expect(typedPage.locator('#budget')).toHaveValue('325000');
  await expect.poll(() => new URL(typedPage.url()).hash).toContain('budget=325000');
  const saved = await typedPage.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), STORAGE_KEY);
  expect(saved.profile.budget).toBe(325000);
  expect(typedErrors).toEqual([]);
  await typedContext.close();
});

test('a saved null or empty budget stays at 0 when the live rate arrives', async ({ browser }) => {
  for (const budget of [null, '']) {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    await context.route('https://open.er-api.com/v6/latest/USD', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          result: 'success',
          rates: { INR: 100 },
          time_last_update_utc: 'Sat, 26 Dec 2026 00:02:31 +0000',
        }),
      }),
    );
    await context.addInitScript(
      ({ key, budget }) => {
        if (localStorage.getItem(key)) return;
        localStorage.setItem(
          key,
          JSON.stringify({
            currency: 'INR',
            profile: {
              goal: 'traffic',
              volume: 250000,
              budget,
              org: 'mid',
              deployment: 'any',
              mustHaves: { hipaa: false, euResidency: false, cookieless: false },
            },
            weights: null,
            compare: ['ga4', 'matomo', 'piwikpro'],
            planTool: null,
            scenarios: [],
          }),
        );
      },
      { key: STORAGE_KEY, budget },
    );
    const page = await context.newPage();
    const errors = trackErrors(page);
    await page.goto('http://127.0.0.1:4173/#/advisor');
    await expect(page.locator('.footer-col-wide')).toContainText('live rate ₹100 = $1');
    await expect(page.locator('#budget')).toHaveValue('0');
    await expect.poll(() => new URL(page.url()).hash).toContain('budget=0');
    expect(errors).toEqual([]);
    await context.close();
  }
});

test('the fallback endpoint supplies the rate when the primary fails', async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  await context.route('https://open.er-api.com/v6/latest/USD', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ result: 'error' }) }),
  );
  await context.route(/api\.frankfurter\.dev/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ base: 'USD', date: '2026-12-24', rates: { INR: 95 } }),
    }),
  );
  const page = await context.newPage();
  const errors = trackErrors(page);
  await page.goto('http://127.0.0.1:4173/#/advisor');
  await expect(page.locator('.page-advisor')).toBeVisible();
  await expect(page.locator('.footer-col-wide')).toContainText('live rate ₹95 = $1 (ECB via Frankfurter, updated 24 Dec 2026)');
  await expect(page.locator('.alt-card').first()).toContainText('₹42,750/yr');
  expect(errors).toEqual([]);
  await context.close();
});

test('unusable endpoint replies with no cache keep the fixed planning rate', async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const badReply = (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ rates: {} }) });
  await context.route('https://open.er-api.com/v6/latest/USD', badReply);
  await context.route(/api\.frankfurter\.dev/, badReply);
  const page = await context.newPage();
  const errors = trackErrors(page);
  await page.goto('http://127.0.0.1:4173/#/advisor');
  await expect(page.locator('.page-advisor')).toBeVisible();
  await expect(page.locator('.footer-col-wide')).toContainText('fixed planning rate ₹90 = $1');
  await expect(page.locator('#budget')).toHaveValue('450000');
  await expect(page.locator('.alt-card').first()).toContainText('₹40,500/yr');
  expect(errors).toEqual([]);
  await context.close();
});

test('a future-dated or malformed cached rate is ignored', async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  await context.addInitScript(() => {
    localStorage.setItem(
      'signal-usd-inr-rate-v1',
      JSON.stringify({ rate: 50, source: 42, date: 'bad', fetchedAt: Date.now() + 86_400_000 }),
    );
  });
  await context.route('https://open.er-api.com/v6/latest/USD', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        result: 'success',
        rates: { INR: 100 },
        time_last_update_utc: 'Sat, 26 Dec 2026 00:02:31 +0000',
      }),
    }),
  );
  const page = await context.newPage();
  const errors = trackErrors(page);
  await page.goto('http://127.0.0.1:4173/#/advisor');
  await expect(page.locator('.page-advisor')).toBeVisible();
  await expect(page.locator('.footer-col-wide')).toContainText('live rate ₹100 = $1');
  await expect(page.locator('.alt-card').first()).toContainText('₹45,000/yr');
  expect(errors).toEqual([]);
  await context.close();
});
