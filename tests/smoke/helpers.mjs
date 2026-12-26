import { expect } from '@playwright/test';

export const ROUTES = [
  { id: 'overview', title: 'Analytics Stack Advisor · Signal', page: '.page-overview' },
  { id: 'advisor', title: 'Advisor · Signal', page: '.page-advisor' },
  { id: 'compare', title: 'Compare tools · Signal', page: '.page-compare' },
  { id: 'lab', title: 'Decision lab · Signal', page: '.page-lab' },
  { id: 'rollout', title: 'Rollout plan · Signal', page: '.page-rollout' },
  { id: 'brief', title: 'Research brief · Signal', page: '.page-brief' },
  { id: 'how-to', title: 'How to use · Signal', page: '.page-howto', nav: false },
];

export function trackErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

export async function openApp(page, route = 'overview') {
  await page.goto(`/#/${route}`);
  await expect(page.locator('#main')).toBeVisible();
}

export async function expectNoPageOverflow(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'page must not scroll sideways').toBeLessThanOrEqual(1);
}
