import { test, expect } from './fixtures';

test.describe('Multi-page navigation', () => {
  test('clicking an internal link performs a full document navigation', async ({ page }) => {
    await page.goto('/');

    // Tag the current JS window; a client-side soft navigation would preserve this property.
    await page.evaluate(() => {
      (window as Window & { __frMpaCheck?: string }).__frMpaCheck = 'initial-doc';
    });

    const targetLink = page.locator('main a[href="/concepts/"]').first();
    await expect(targetLink).toBeVisible();

    await Promise.all([page.waitForURL('**/concepts/'), targetLink.click()]);

    const navState = await page.evaluate(() => {
      const entries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
      return {
        markerPreserved: (window as Window & { __frMpaCheck?: string }).__frMpaCheck === 'initial-doc',
        navCount: entries.length,
        navName: entries[0]?.name ?? '',
      };
    });

    expect(navState.markerPreserved).toBe(false);
    expect(navState.navCount).toBe(1);
    expect(navState.navName).toContain('/concepts/');
  });

  test('footer BuiltWith links colophon and keeps unproven concepts as plain text', async ({
    page,
  }) => {
    await page.goto('/');

    const builtWith = page.getByTestId('built-with');
    await expect(builtWith).toBeVisible();
    await expect(builtWith.locator('a[href="/colophon/"]')).toBeVisible();

    const unprovenSpans = builtWith.locator('[data-built-with-unproven]');
    const count = await unprovenSpans.count();
    if (count > 0) {
      const firstId = await unprovenSpans.first().getAttribute('data-built-with-unproven');
      expect(firstId).toBeTruthy();
      await expect(builtWith.locator(`a[href="/concepts/${firstId}/"]`)).toHaveCount(0);
    }
  });
});
