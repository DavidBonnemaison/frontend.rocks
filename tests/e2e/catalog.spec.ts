import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from './fixtures';

const DIST_CONCEPTS_HTML = path.join(process.cwd(), 'dist', 'concepts', 'index.html');
const TOTAL_CONCEPTS = fs
  .readdirSync(path.join(process.cwd(), 'content', 'concepts'))
  .filter((f) => f.endsWith('.mdx') || f.endsWith('.md')).length;

test.describe('Concepts catalog (/concepts/)', () => {
  test('renders the complete concept list directly in static HTML without JavaScript', () => {
    expect(fs.existsSync(DIST_CONCEPTS_HTML), 'dist/concepts/index.html must exist').toBe(true);
    const html = fs.readFileSync(DIST_CONCEPTS_HTML, 'utf-8');
    const matches = html.match(/<li[^>]+data-domain="/g) ?? [];
    expect(matches.length).toBe(TOTAL_CONCEPTS);
  });

  test('filters by domain, updates URL, and preserves filter after reload', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/concepts/', { waitUntil: 'networkidle' });

    const visibleItems = page.locator('#concepts-catalog-list > li:not([hidden])');
    await expect(visibleItems).toHaveCount(TOTAL_CONCEPTS);

    const cssBtn = page.getByRole('button', { name: 'CSS & Layout' });
    await cssBtn.click();
    await expect(cssBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/domain=css-layout/);

    const filteredCount = await visibleItems.count();
    expect(filteredCount).toBeGreaterThan(0);
    expect(filteredCount).toBeLessThan(TOTAL_CONCEPTS);

    await page.reload({ waitUntil: 'networkidle' });
    await expect(cssBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(visibleItems).toHaveCount(filteredCount);

    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(visibleItems).toHaveCount(TOTAL_CONCEPTS);
  });
});
