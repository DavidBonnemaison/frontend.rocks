import { test, expect } from './fixtures';

test.describe('Concept map (/map/)', () => {
  test('renders SVG map, finds "container" via Find a concept, and opens detail panel', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/map/', { waitUntil: 'networkidle' });

    const svg = page.locator('svg.map-svg');
    await expect(svg).toBeVisible();
    await expect(svg).toHaveAttribute('role', 'img');
    await expect(svg).toHaveAttribute('aria-label', /Map of \d+ concepts in 11 domains/);

    const findInput = page.getByRole('combobox', { name: /Find a concept/i });
    await findInput.fill('container');
    await findInput.press('Enter');

    const panel = page.getByTestId('map-detail-panel');
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('link', { name: /Open concept/i })).toBeVisible();
  });

  test('produces no longtask > 50ms during wheel zoom in Chromium', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'PerformanceObserver longtask is Chromium-specific');

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/map/', { waitUntil: 'networkidle' });
    await expect(page.locator('svg.map-svg')).toBeVisible();

    await page.evaluate(() => {
      const w = window as unknown as { __longTasks?: number[] };
      w.__longTasks = [];
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration > 50) {
            w.__longTasks!.push(entry.duration);
          }
        }
      });
      observer.observe({ type: 'longtask', buffered: false });
    });

    const box = await page.locator('svg.map-svg').boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);

    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, -120);
      await page.waitForTimeout(30);
    }

    const longTasks = await page.evaluate(() => {
      return (window as unknown as { __longTasks?: number[] }).__longTasks ?? [];
    });
    expect(longTasks).toEqual([]);
  });
});
