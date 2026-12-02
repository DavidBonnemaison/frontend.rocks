import { expect, test } from '@playwright/test';

function countPdfPages(pdfBuffer: Buffer): number {
  const latin1 = pdfBuffer.toString('latin1');
  const matches = latin1.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 0;
}

test.describe('Deep Dive print & Save as PDF (US-43.7)', () => {
  test('hides navigation in print media, shows Proof receipt, and generates a PDF of more than 3 pages', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/deep-dives/fixture-deep-dive/');

    await expect(page.getByRole('button', { name: 'Save as PDF' })).toBeVisible();

    await page.emulateMedia({ media: 'print' });

    const navHidden = await page.evaluate(() => {
      const selectors = ['header', 'nav', 'footer', '.reading-progress', '.figure-controls'];
      return selectors.every((sel) => {
        const els = Array.from(document.querySelectorAll(sel));
        return els.every((el) => getComputedStyle(el).display === 'none');
      });
    });
    expect(navHidden).toBe(true);

    await expect(page.locator('.deep-dive-print-receipt')).toBeVisible();
    await expect(page.locator('.deep-dive-print-receipt')).toContainText('Proof receipt');

    // Generate PDF in memory (never written or committed to repo)
    const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true });
    const pageCount = countPdfPages(pdfBuffer);
    expect(pageCount).toBeGreaterThan(3);
  });
});
