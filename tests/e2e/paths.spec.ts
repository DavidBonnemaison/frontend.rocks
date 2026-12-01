import { test, expect } from './fixtures';

test.describe('Learning paths', () => {
  test('renders /paths/ and /paths/[id]/, keeps ?path= while navigating, persists progress and reflects it on / and /map/', async ({
    page,
  }) => {
    await page.goto('/paths/', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1, name: /^Paths$/i })).toBeVisible();

    const firstPathRow = page.locator('main a[href^="/paths/"]').first();
    await expect(firstPathRow).toBeVisible();
    await firstPathRow.click();
    await page.waitForURL(/\/paths\/[^/]+\/$/);

    const stepLinks = page.locator('.path-step-title a');
    const stepCount = await stepLinks.count();
    expect(stepCount).toBeGreaterThan(0);
    for (let i = 0; i < stepCount; i++) {
      await expect(stepLinks.nth(i)).toHaveAttribute('href', /\?path=/);
    }

    const firstStepHref = await stepLinks.first().getAttribute('href');
    expect(firstStepHref).toBeTruthy();
    const expectedPath = new URL(firstStepHref!, 'http://127.0.0.1:4173').searchParams.get('path');
    expect(expectedPath).toBeTruthy();

    await stepLinks.first().click();
    await page.waitForURL(new RegExp(`path=${expectedPath}`));

    await expect(page.getByTestId('path-progress-bar-top')).toBeVisible();
    await expect(page.getByTestId('path-progress-bar-bottom')).toBeVisible();
    await expect(page.getByTestId('path-step-indicator-top')).toContainText('Step 1 /');

    const understoodBtn = page.getByTestId('concept-understood-toggle-top');
    await understoodBtn.click();
    await expect(understoodBtn).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('path-next-link-top').click();
    await page.waitForURL(new RegExp(`path=${expectedPath}`));
    await expect(page.getByTestId('path-step-indicator-top')).toContainText('Step 2 /');

    await page.reload();
    await expect(page.getByTestId('path-step-indicator-top')).toContainText('1/');

    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('body')).toContainText('1/');

    await page.goto('/map/', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-explored="true"]').first()).toBeVisible();
  });
});
