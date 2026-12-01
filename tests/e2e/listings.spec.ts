import { test, expect } from './fixtures';
import fs from 'node:fs';
import path from 'node:path';

const totalAutopsies = fs
  .readdirSync(path.join(process.cwd(), 'content', 'autopsies'))
  .filter((f) => f.endsWith('.mdx')).length;

test.describe('Listing pages', () => {
  test('lists every autopsy and filters by failure mode @smoke', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/autopsies/', { waitUntil: 'networkidle' });

    const cards = page.locator('main article');
    await expect(cards).toHaveCount(totalAutopsies);

    const filterGroup = page.getByRole('group', { name: 'Filter by failure mode' });
    const allBtn = filterGroup.getByRole('button', { name: /All Failure Modes/ });
    await expect(allBtn).toHaveAttribute('aria-pressed', 'true');

    const corruptionBtn = filterGroup.getByRole('button', { name: /Silent Data Corruption/ });
    await corruptionBtn.click();
    await expect(corruptionBtn).toHaveAttribute('aria-pressed', 'true');

    const corruptionCount = await cards.count();
    expect(corruptionCount).toBeGreaterThan(0);
    expect(corruptionCount).toBeLessThan(totalAutopsies);
    for (let i = 0; i < corruptionCount; i++) {
      await expect(cards.nth(i)).toContainText('Silent Data Corruption');
    }

    const freezeBtn = filterGroup.getByRole('button', { name: /Main-Thread Freeze/ });
    await freezeBtn.click();
    await expect(freezeBtn).toHaveAttribute('aria-pressed', 'true');

    const freezeCount = await cards.count();
    expect(freezeCount).toBeGreaterThan(0);
    expect(freezeCount).toBeLessThan(totalAutopsies);
    for (let i = 0; i < freezeCount; i++) {
      await expect(cards.nth(i)).toContainText('Main-Thread Freeze');
    }

    await allBtn.click();
    await expect(cards).toHaveCount(totalAutopsies);
  });

  test('keeps /platform/baseline/ badges on a single line at 390x844', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto('/platform/baseline/', { waitUntil: 'networkidle' });
    const badges = page.locator('.badge');
    const count = await badges.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < Math.min(count, 20); i++) {
      const h = await badges.nth(i).evaluate((el) => el.getBoundingClientRect().height);
      expect(h, `Badge ${i} wrapped onto multiple lines`).toBeLessThanOrEqual(32);
    }
  });
});
