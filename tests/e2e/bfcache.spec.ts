import { test, expect } from '@playwright/test';

test.describe('Back/Forward Cache (bfcache)', () => {
  test('restores the concepts catalog from bfcache on browser back', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as Window & { __restored?: boolean };
      w.__restored = false;
      window.addEventListener('pageshow', (e) => {
        if (e.persisted) {
          w.__restored = true;
        }
      });
    });

    await page.goto('/concepts/');
    const firstConceptLink = page.locator('#concepts-catalog-list a[href^="/concepts/"]').first();
    await expect(firstConceptLink).toBeVisible();

    await Promise.all([page.waitForURL(/\/concepts\/[^/]+\//), firstConceptLink.click()]);
    await page.goBack({ waitUntil: 'commit' });
    await page.waitForTimeout(200);
    expect(page.url()).toContain('/concepts/');

    const state = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as
        | (PerformanceNavigationTiming & { notRestoredReasons?: unknown })
        | undefined;
      return {
        restored: (window as Window & { __restored?: boolean }).__restored === true,
        notRestoredReasons: nav?.notRestoredReasons ?? null,
      };
    });

    expect(
      state.restored,
      `bfcache not restored on /concepts/. notRestoredReasons=${JSON.stringify(state.notRestoredReasons)}`
    ).toBe(true);
  });

  test('restores the symptoms index from bfcache on browser back', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as Window & { __restored?: boolean };
      w.__restored = false;
      window.addEventListener('pageshow', (e) => {
        if (e.persisted) {
          w.__restored = true;
        }
      });
    });

    await page.goto('/symptoms/');
    const firstSymptomLink = page.locator('#symptoms-index-list a[href^="/symptoms/"]').first();
    await expect(firstSymptomLink).toBeVisible();

    await Promise.all([page.waitForURL(/\/symptoms\/[^/]+\//), firstSymptomLink.click()]);
    await page.goBack({ waitUntil: 'commit' });
    await page.waitForTimeout(200);
    expect(page.url()).toContain('/symptoms/');

    const state = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as
        | (PerformanceNavigationTiming & { notRestoredReasons?: unknown })
        | undefined;
      return {
        restored: (window as Window & { __restored?: boolean }).__restored === true,
        notRestoredReasons: nav?.notRestoredReasons ?? null,
      };
    });

    expect(
      state.restored,
      `bfcache not restored on /symptoms/. notRestoredReasons=${JSON.stringify(state.notRestoredReasons)}`
    ).toBe(true);
  });
});
