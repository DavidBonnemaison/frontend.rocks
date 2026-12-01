import { test, expect } from '@playwright/test';

test.use({ channel: 'chromium' });

test.describe('Speculation Rules prerender', () => {
  test.describe.configure({ retries: 2 });

  test('hovering an internal link triggers Speculation Rules prerender for the target document', async ({
    page,
  }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Preload.enable');

    const ruleSets: Array<{ errorType?: string; sourceText?: string }> = [];
    const prerenderEvents: Array<{ url: string; status: string; prerenderStatus?: string }> = [];

    cdp.on('Preload.ruleSetUpdated', (event) => {
      ruleSets.push({
        errorType: event.ruleSet.errorType,
        sourceText: event.ruleSet.sourceText,
      });
    });
    cdp.on('Preload.prerenderStatusUpdated', (event) => {
      prerenderEvents.push({
        url: event.key.url,
        status: event.status,
        prerenderStatus: event.prerenderStatus,
      });
    });

    await page.goto('/');

    const hasSpecRules = await page.evaluate(
      () => document.querySelectorAll('script[type="speculationrules"]').length > 0
    );
    expect(hasSpecRules).toBe(true);
    expect(ruleSets.length).toBeGreaterThan(0);
    expect(ruleSets.every((r) => !r.errorType)).toBe(true);

    const link = page.locator('a[href="/colophon/"]').first();
    await link.scrollIntoViewIfNeeded();
    await link.hover();
    await page.waitForTimeout(500);

    const colophonAttempt = prerenderEvents.find((e) => e.url.endsWith('/colophon/'));
    expect(
      colophonAttempt,
      `Expected Chromium Speculation Rules to trigger prerender on hover for /colophon/, got: ${JSON.stringify(prerenderEvents)}`
    ).toBeDefined();

    await Promise.all([page.waitForURL('**/colophon/'), link.click()]);

    if (colophonAttempt?.prerenderStatus !== 'PrerenderingDisabledByDevTools') {
      const activationStart = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0] as
          | (PerformanceNavigationTiming & { activationStart?: number })
          | undefined;
        return nav?.activationStart ?? 0;
      });
      expect(activationStart).toBeGreaterThan(0);
    }
  });

  test('analytics waits for activation before recording a prerendered pageview', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem('fr-analytics-debug', '1');
      } catch {
        // ignore
      }
    });

    await page.goto('/');
    await page.waitForTimeout(100);

    const link = page.locator('a[href="/colophon/"]').first();
    await link.scrollIntoViewIfNeeded();
    await link.hover();
    await page.waitForTimeout(500);

    // Before click, the active page should only have recorded '/' and never '/colophon/'
    const beforeClick = await page.evaluate(
      () => (window as Window & { __frAnalyticsDebug?: Array<{ path: string; event: boolean }> }).__frAnalyticsDebug ?? []
    );
    expect(beforeClick.filter((e) => !e.event && e.path === '/colophon/')).toHaveLength(0);

    await Promise.all([page.waitForURL('**/colophon/'), link.click()]);
    await page.waitForTimeout(150);

    const afterClick = await page.evaluate(
      () => (window as Window & { __frAnalyticsDebug?: Array<{ path: string; event: boolean }> }).__frAnalyticsDebug ?? []
    );
    const colophonViews = afterClick.filter((e) => !e.event && e.path === '/colophon/');
    expect(colophonViews).toHaveLength(1);
  });
});
