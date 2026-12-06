import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const PAGES = [
  '/',
  '/concepts/',
  '/concepts/browser-rendering-pipeline/',
  '/autopsies/double-payment-race-condition/',
  '/symptoms/z-index-ignored/',
  '/map/',
  '/debug/',
  '/platform/',
  '/colophon/',
  '/404.html',
];

async function waitForSettledAnimations(page: import('@playwright/test').Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Wait two frames so CSS transitions/animations triggered by recent DOM changes have started.
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );
    const finiteAnimations = document.getAnimations().filter((a) => {
      const timing = a.effect?.getComputedTiming();
      return (
        a.timeline === document.timeline &&
        a.playState === 'running' &&
        timing != null &&
        timing.iterations !== Infinity
      );
    });
    await Promise.allSettled(finiteAnimations.map((a) => a.finished));
  });
}

async function expectNoAxeViolations(page: import('@playwright/test').Page, label: string) {
  await waitForSettledAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const formatted = results.violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help} — ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join(', ')}`
  );
  expect(formatted, `Axe violations on ${label}`).toEqual([]);
}

test.describe('Accessibility (axe-core WCAG 2.2 AA)', () => {
  for (const route of PAGES) {
    test(`${route} has zero violations in light and dark themes`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });

      await page.goto(route);
      await expectNoAxeViolations(page, `${route} (light)`);

      await page.evaluate(() => {
        window.localStorage.setItem('fr-theme', 'dark');
      });
      await page.reload();
      await expectNoAxeViolations(page, `${route} (dark)`);
    });
  }

  test('open interactive states have zero axe violations', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. NavMenu open
    await page.goto('/');
    await page.locator('.nav-menu-trigger').first().click();
    await expect(page.locator('.nav-menu-popover:popover-open').first()).toBeVisible();
    await expectNoAxeViolations(page, 'NavMenu open');
    await page.keyboard.press('Escape');

    // 2. Command palette (Cmd+K) open with results
    await page.getByTestId('cmdk-trigger').click();
    const cmdkInput = page.locator('.cmdk-dialog input[role="combobox"]');
    await expect(cmdkInput).toBeVisible();
    await cmdkInput.fill('agents');
    await page.waitForTimeout(150);
    await expectNoAxeViolations(page, 'CommandPalette open with results');
    await page.keyboard.press('Escape');

    // 3. ClaimMarker popover open
    await page.goto('/dev/components/');
    await page
      .locator('#proof-visuals')
      .evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
    const marker = page.locator('.claim-marker').first();
    await marker.click();
    await expect(page.locator('.claim-popover:popover-open').first()).toBeVisible();
    await expectNoAxeViolations(page, 'ClaimMarker popover open');
    await page.keyboard.press('Escape');

    // 4. Map detail panel open
    await page.goto('/map/');
    const mapInput = page.locator('.map-find-input');
    await expect(mapInput).toBeVisible();
    await mapInput.fill('container');
    const firstOption = page.locator('.map-find-option').first();
    await expect(firstOption).toBeVisible();
    await firstOption.click();
    await expect(page.locator('.map-side-panel')).toBeVisible();
    await expectNoAxeViolations(page, 'Map detail panel open');

    // 5. Mobile menu open (390px)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await expect(page.locator('dialog.ui-dialog[open]')).toBeVisible();
    await expectNoAxeViolations(page, 'MobileNav dialog open (390px)');
  });
});
