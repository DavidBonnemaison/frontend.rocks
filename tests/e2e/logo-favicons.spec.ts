import { test, expect } from './fixtures';
import { SRGB } from '../../src/lib/design/tokens.generated';

test.describe('Logo, favicons, and visual metadata', () => {
  test('head declares SVG favicon, apple-touch-icon, and a single theme-color without media', async ({
    page,
    request,
  }) => {
    await page.goto('/');

    const svgIcon = page.locator('head link[rel="icon"][type="image/svg+xml"]');
    await expect(svgIcon).toHaveCount(1);
    await expect(svgIcon).toHaveAttribute('href', '/favicon.svg');

    const appleIcon = page.locator('head link[rel="apple-touch-icon"]');
    await expect(appleIcon).toHaveCount(1);
    await expect(appleIcon).toHaveAttribute('href', '/apple-touch-icon.png');
    await expect(appleIcon).toHaveAttribute('sizes', '180x180');

    const themeColorMetas = page.locator('head meta[name="theme-color"]');
    await expect(themeColorMetas).toHaveCount(1);
    await expect(themeColorMetas.first()).toHaveAttribute('content', SRGB.light.paper);
    const mediaAttr = await themeColorMetas.first().getAttribute('media');
    expect(mediaAttr).toBeNull();

    for (const assetPath of [
      '/favicon.svg',
      '/favicon-16x16.png',
      '/favicon-32x32.png',
      '/favicon.ico',
      '/apple-touch-icon.png',
    ]) {
      const res = await request.get(assetPath);
      expect(res.ok(), `Expected ${assetPath} to return 200`).toBe(true);
    }
  });

  test('gallery renders Logo wordmark and mark with theme-responsive ink and accent fills', async ({
    page,
  }) => {
    await page.goto('/dev/components/');

    const lightWordmark = page.locator('#logo [data-theme="light"] svg.logo[data-variant="wordmark"]').first();
    const darkWordmark = page.locator('#logo [data-theme="dark"] svg.logo[data-variant="wordmark"]').first();
    const lightMark = page.locator('#logo [data-theme="light"] svg.logo[data-variant="mark"]').first();

    await expect(lightWordmark).toHaveAttribute('role', 'img');
    await expect(lightWordmark).toHaveAttribute('aria-label', 'frontend.rocks');
    await expect(lightMark).toHaveAttribute('role', 'img');
    await expect(lightMark).toHaveAttribute('aria-label', 'frontend.rocks');

    const lightRectFill = await lightWordmark.locator('rect').evaluate((el) => getComputedStyle(el).fill);
    const darkRectFill = await darkWordmark.locator('rect').evaluate((el) => getComputedStyle(el).fill);
    expect(lightRectFill).not.toBe(darkRectFill);
  });
});
