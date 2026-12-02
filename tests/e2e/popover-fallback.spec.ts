import { test, expect } from './fixtures';

async function expectInsideViewport(
  page: import('@playwright/test').Page,
  locator: import('@playwright/test').Locator
) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  const viewport = await page.evaluate(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
}

test.describe('Popover anchor positioning and fallback @firefox', () => {
  test('NavMenu popover stays inside the viewport @firefox', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const trigger = page.locator('.nav-menu-trigger').first();
    await trigger.click();

    const panel = page.locator('.nav-menu-popover:popover-open').first();
    await expectInsideViewport(page, panel);
  });

  test('ClaimMarker popover stays inside the viewport @firefox', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/dev/components/');

    const trigger = page.locator('.claim-marker').first();
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();

    const panel = page.locator('.claim-popover:popover-open').first();
    await expectInsideViewport(page, panel);
  });
});
