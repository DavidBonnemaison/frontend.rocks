import { test, expect } from './fixtures';

test.describe('Header navigation and mobile dialog', () => {
  test('opens each desktop menu on click and keyboard, tracks aria-expanded, and closes on Escape @smoke', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });

    const nav = page.getByRole('navigation', { name: 'Primary navigation' });
    for (const label of ['Learn', 'Debug', 'Platform']) {
      const btn = nav.getByRole('button', { name: label });
      await expect(btn).toBeVisible();
      await expect(btn).toHaveAttribute('aria-expanded', 'false');

      await btn.click();
      await expect(btn).toHaveAttribute('aria-expanded', 'true');

      await page.keyboard.press('Escape');
      await expect(btn).toHaveAttribute('aria-expanded', 'false');
      await expect(btn).toBeFocused();
    }

    // Keyboard open with Enter
    const debugBtn = nav.getByRole('button', { name: 'Debug' });
    await debugBtn.focus();
    await page.keyboard.press('Enter');
    await expect(debugBtn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('a[href="/diagnose/"]').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(debugBtn).toHaveAttribute('aria-expanded', 'false');
  });

  test('opens mobile <dialog> at 390px, closes on Escape, and returns focus to the trigger', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });

    const trigger = page.getByRole('button', { name: 'Open navigation menu' });
    await expect(trigger).toBeVisible();
    await trigger.click();

    const dialog = page.locator('dialog.ui-dialog[open]');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test('omits unavailable links from both desktop and mobile navigation HTML', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });

    for (const hiddenHref of ['/deep-dives/', '/debug/#paste', '/changelog/', '/interop-gaps/']) {
      await expect(page.locator(`header a[href="${hiddenHref}"]`)).toHaveCount(0);
      await expect(page.locator(`footer a[href="${hiddenHref}"]`)).toHaveCount(0);
    }
  });
});
