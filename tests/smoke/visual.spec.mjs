import { test, expect } from '@playwright/test';
import { ROUTES, openApp, expectNoPageOverflow } from './helpers.mjs';

// Full-page image checks for every screen at desktop and mobile sizes.
// They catch layout changes such as large empty gaps, clipped text, or
// shifted sections. Refresh the saved images after an intended visual change:
//   npx playwright test visual --update-snapshots
const SIZES = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'mobile', width: 390, height: 844 },
];

for (const size of SIZES) {
  test.describe(`${size.name} screens match their saved images`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test('all six screens', async ({ page }) => {
      for (const route of ROUTES) {
        await openApp(page, route.id);
        await expect(page.locator(route.page)).toBeVisible();
        await expectNoPageOverflow(page);
        await expect(page).toHaveScreenshot(`${size.name}-${route.id}.png`, { fullPage: true });
      }
    });
  });
}
