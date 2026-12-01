import { test, expect } from './fixtures';

test.describe('Reduced motion', () => {
  test('respects prefers-reduced-motion: reduce on hero demo, reading progress, and popovers', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Homepage hero figure does not auto-advance over 7 seconds
    await page.goto('/', { waitUntil: 'networkidle' });
    const heroDemo = page.locator('.home-hero-demo');
    if ((await heroDemo.count()) > 0) {
      await expect(heroDemo.locator('[data-testid="experiment-lab"]')).toBeVisible();
      const beforeStep = await heroDemo.getAttribute('data-demo-step');
      const beforeHtml = await heroDemo.innerHTML();
      await page.waitForTimeout(7_000);
      const afterStep = await heroDemo.getAttribute('data-demo-step');
      const afterHtml = await heroDemo.innerHTML();
      expect(afterStep).toBe(beforeStep);
      expect(afterHtml).toBe(beforeHtml);
    }

    // 2. Popover open produces no non-zero duration animations
    await page.locator('.nav-menu-trigger').first().click();
    const popover = page.locator('.nav-menu-popover:popover-open').first();
    await expect(popover).toBeVisible();
    const nonZeroAnims = await popover.evaluate((el) => {
      return el
        .getAnimations()
        .filter((a) => {
          const timing = a.effect?.getTiming();
          const dur = typeof timing?.duration === 'number' ? timing.duration : 0;
          return dur > 0;
        })
        .map((a) => (a as CSSAnimation).animationName || 'transition');
    });
    expect(nonZeroAnims).toEqual([]);

    // 3. Concept page reading progress bar is hidden
    await page.goto('/concepts/browser-rendering-pipeline/');
    const display = await page.evaluate(() => {
      const el = document.querySelector('.reading-progress');
      return el ? getComputedStyle(el).display : null;
    });
    expect(display).toBe('none');
  });
});
