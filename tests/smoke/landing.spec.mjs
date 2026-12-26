import { test, expect } from '@playwright/test';
import { trackErrors, openApp, expectNoPageOverflow } from './helpers.mjs';

test('landing pour motion animates on entry and the liquid rail follows scroll', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page, 'overview');
  await expect(page.locator('.pour-trail')).toBeVisible();
  const heroAnimations = await page.locator('.hero-copy').evaluate((el) => el.getAnimations().length);
  expect(heroAnimations).toBeGreaterThan(0);

  await page.locator('#tradeoffs').scrollIntoViewIfNeeded();
  await expect
    .poll(async () =>
      Number(await page.locator('.pour-trail').evaluate((el) => el.style.getPropertyValue('--pour-progress') || 0)),
    )
    .toBeGreaterThan(0);
  await expect(page.locator('#tradeoffs .chart-card')).toBeVisible();
  await expect
    .poll(() => page.locator('#tradeoffs .chart-card').evaluate((el) => getComputedStyle(el).opacity))
    .toBe('1');
  expect(errors).toEqual([]);
});

test('reduced motion shows the landing content without the pour animation', async ({ page }) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page, 'overview');
  await expect(page.locator('.hero-copy h1')).toBeVisible();
  await expect(page.locator('.pour-trail')).toBeHidden();
  const heroStyle = await page.locator('.hero-copy').evaluate((el) => {
    const style = getComputedStyle(el);
    return { opacity: style.opacity, transform: style.transform };
  });
  expect(heroStyle.opacity).toBe('1');
  expect(heroStyle.transform).toBe('none');
  const runningAnimations = await page.evaluate(
    () => document.getAnimations().filter((anim) => anim.playState === 'running').length,
  );
  expect(runningAnimations).toBe(0);

  await page.locator('.process-band').scrollIntoViewIfNeeded();
  await expect(page.locator('.process-band')).toBeVisible();
  await expect(page.locator('.process-band')).toHaveCSS('opacity', '1');
  await expectNoPageOverflow(page);
  expect(errors).toEqual([]);
});
