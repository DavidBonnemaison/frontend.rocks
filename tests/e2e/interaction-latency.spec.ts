import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from './fixtures';

const BUDGETS = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'perf-budgets.json'), 'utf-8')
) as {
  lab: { maxEventDurationMs: number; cpuThrottling: number };
};

test.describe('max event duration in lab (INP proxy)', () => {
  test.describe.configure({ retries: 2 });

  test('interactive controls stay within the lab event duration budget under 4x CPU throttling', async ({
    page,
  }) => {
    const cdp = await page.context().newCDPSession(page);

    const installObserver = async () => {
      await page.evaluate(() => {
        const w = window as Window & { __maxEvent?: number; __maxEventDetail?: string };
        w.__maxEvent = 0;
        w.__maxEventDetail = '';
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const eventEntry = entry as PerformanceEventTiming & { interactionId?: number };
            // INP proxy measures discrete user interactions (interactionId > 0), not passive hover/pointerout.
            if (!eventEntry.interactionId) continue;
            if (eventEntry.duration > (w.__maxEvent ?? 0)) {
              w.__maxEvent = eventEntry.duration;
              const target = eventEntry.target as HTMLElement | null;
              w.__maxEventDetail = `${eventEntry.name} on ${target?.tagName || 'unknown'}`;
            }
          }
        }).observe({ type: 'event', durationThreshold: 16, buffered: false } as PerformanceObserverInit);
      });
    };

    let worstMs = 0;
    let worstDetail = '';
    const sampleMax = async (pageLabel: string) => {
      await page.waitForTimeout(100);
      const { val, detail } = await page.evaluate(() => {
        const w = window as Window & { __maxEvent?: number; __maxEventDetail?: string };
        return { val: w.__maxEvent ?? 0, detail: w.__maxEventDetail ?? '' };
      });
      if (val > worstMs) {
        worstMs = val;
        worstDetail = `${pageLabel}: ${detail}`;
      }
    };

    // 1. Homepage: NavMenu + Cmd-K typing
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await installObserver();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: BUDGETS.lab.cpuThrottling });

    await page.locator('.nav-menu-trigger').first().click();
    await page.keyboard.press('Escape');

    await page.getByTestId('cmdk-trigger').click();
    const cmdkInput = page.locator('.cmdk-dialog input[role="combobox"]');
    await expect(cmdkInput).toBeVisible();
    await cmdkInput.type('layout', { delay: 30 });
    await page.keyboard.press('Escape');
    await sampleMax('/');

    // 2. Real concept page: ThemeToggle (or ProofModeToggle if present)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await page.goto('/concepts/browser-rendering-pipeline/', { waitUntil: 'networkidle' });
    await installObserver();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: BUDGETS.lab.cpuThrottling });

    const themeToggle = page.locator('header.site-header button[aria-label*="theme" i], header.site-header button[role="switch"]').first();
    if ((await themeToggle.count()) > 0) {
      await themeToggle.click();
    }
    const proofToggle = page.locator('button[role="switch"]').first();
    if ((await proofToggle.count()) > 0) {
      await proofToggle.scrollIntoViewIfNeeded();
      await proofToggle.click();
    }
    await sampleMax('/concepts/browser-rendering-pipeline/');

    // 3. Components gallery: ClaimMarker + RangeControl (5 steps)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await page.goto('/dev/components/', { waitUntil: 'networkidle' });
    await installObserver();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: BUDGETS.lab.cpuThrottling });

    const claimMarker = page.locator('.claim-marker').first();
    if ((await claimMarker.count()) > 0) {
      await claimMarker.scrollIntoViewIfNeeded();
      await claimMarker.click();
      await page.keyboard.press('Escape');
    }

    const range = page.locator('input[type="range"]').first();
    if ((await range.count()) > 0) {
      await range.scrollIntoViewIfNeeded();
      await range.focus();
      for (let i = 0; i < 5; i++) {
        await page.keyboard.press('ArrowRight');
      }
    }
    await sampleMax('/dev/components/');

    expect(
      worstMs,
      `Max event duration in lab (${worstMs.toFixed(1)} ms, ${worstDetail}) exceeded ${BUDGETS.lab.maxEventDurationMs} ms`
    ).toBeLessThanOrEqual(BUDGETS.lab.maxEventDurationMs);
  });
});
