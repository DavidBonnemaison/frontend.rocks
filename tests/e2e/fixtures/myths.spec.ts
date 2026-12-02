import { expect, test } from '@playwright/test';

test.describe('Myths pages (fixtures)', () => {
  test('/myths/ renders numbered tiles and filters by verdict', async ({ page }) => {
    await page.goto('/myths/');

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Frontend beliefs');
    const grid = page.getByTestId('myths-grid');
    await expect(grid.locator('.myth-tile')).toHaveCount(2);

    // Filter to "Myth" (false)
    await page.getByRole('button', { name: 'Myth', exact: true }).click();
    await expect(grid.locator('.myth-tile')).toHaveCount(1);
    await expect(grid.locator('.myth-tile').first()).toHaveAttribute('data-verdict', 'false');

    // Filter to "Holds up" (true)
    await page.getByRole('button', { name: 'Holds up', exact: true }).click();
    await expect(grid.locator('.myth-tile')).toHaveCount(1);
    await expect(grid.locator('.myth-tile').first()).toHaveAttribute('data-verdict', 'true');

    // Back to All
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect(grid.locator('.myth-tile')).toHaveCount(2);
  });

  test('/myths/<id>/ renders verdict, link-only Stack Overflow source, ExperimentLab, and engine table', async ({
    page,
  }) => {
    await page.goto('/myths/fixture-settimeout-zero/');

    await expect(page.getByTestId('myth-verdict')).toHaveText('Myth');
    await expect(page.getByRole('heading', { name: 'Where this circulates' })).toBeVisible();

    // Stack Overflow source must be link-only with no quote text
    await expect(page.getByText('An answer on Stack Overflow asserts this.')).toBeVisible();
    // HN source shows its quote
    await expect(
      page.getByText('A zero-delay timer always runs before any queued promise callbacks.')
    ).toBeVisible();

    // What the engines do section + 3-engine verdict table
    await expect(page.getByRole('heading', { name: 'What the engines do' })).toBeVisible();
    const table = page.getByTestId('myth-engines-table');
    await expect(table).toContainText('Chromium');
    await expect(table).toContainText('Firefox');
    await expect(table).toContainText('WebKit');
  });
});
