import { test, expect } from './fixtures';

test.describe('Home page', () => {
  test('renders hero, featured piece, symptoms, paths, and concepts with zero mobile overflow @smoke', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });

    await expect(
      page.getByRole('heading', { level: 1, name: /Frontend, with receipts\./i }),
    ).toBeVisible();

    await expect(page.getByRole('heading', { name: /Autopsies & Deep Dives/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /What's broken\?/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Paths$/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Concepts$/i })).toBeVisible();

    // Mobile 390px zero horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow, 'Home mobile horizontal overflow').toBe(false);
    expect(errors).toEqual([]);
  });

  test('does not auto-advance hero demo under prefers-reduced-motion: reduce', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });

    const demo = page.locator('.home-hero-demo');
    if ((await demo.count()) > 0) {
      const initialStep = await demo.getAttribute('data-demo-step');
      await page.waitForTimeout(7000);
      const afterStep = await demo.getAttribute('data-demo-step');
      expect(afterStep).toBe(initialStep);
    }
  });

  test('suggests z-index-ignored first in What is broken? and navigates on Enter', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });

    const input = page.getByRole('combobox', { name: /What's broken\?/i });
    await expect(input).toBeVisible();
    await input.fill('z-index');

    const firstOption = page.locator('.symptom-search-option').first();
    await expect(firstOption).toBeVisible();
    await expect(firstOption).toHaveAttribute('href', '/symptoms/z-index-ignored/');

    await input.press('Enter');
    await page.waitForURL('**/symptoms/z-index-ignored/');
  });
});
