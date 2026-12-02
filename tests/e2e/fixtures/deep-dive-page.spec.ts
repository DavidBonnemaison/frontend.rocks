import { expect, test } from '@playwright/test';

test.describe('Deep Dive fixture page (US-43.5)', () => {
  test('renders index and detail page, updates figure on step 2, and supports Back to step', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/deep-dives/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Long-form mechanical essays');
    await expect(page.locator('a[href="/deep-dives/fixture-deep-dive/"]')).toBeVisible();

    await page.goto('/deep-dives/fixture-deep-dive/');
    await expect(page.getByTestId('deep-dive-article')).toBeVisible();

    const firstFigureWrap = page.locator('.deep-dive-figure-wrap').first();
    await expect(firstFigureWrap).toHaveAttribute('data-experiment', 'container-query-inline-size');
    await expect(firstFigureWrap.locator('h3')).toContainText(
      'Does the card switch to two columns'
    );

    // Step 1 starts active
    const step1 = page.locator('#step-1');
    const step2 = page.locator('#step-2');
    await expect(step1).toHaveAttribute('aria-current', 'step');

    // Scroll Step 2 into the center of the viewport so IntersectionObserver activates it
    await step2.scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      const el = document.querySelector('#step-2');
      if (el) {
        const rect = el.getBoundingClientRect();
        window.scrollBy(0, rect.top - window.innerHeight / 2 + rect.height / 2);
      }
    });
    await expect(firstFigureWrap).toHaveAttribute('data-active-step', '2', { timeout: 5000 });
    await expect(step2).toHaveAttribute('aria-current', 'step');

    // Interact with the figure to trigger the "Back to step 2" reset control
    await firstFigureWrap.locator('.deep-dive-figure').click({ position: { x: 10, y: 10 } });
    const backBtn = firstFigureWrap.getByRole('button', { name: /Back to step 2/i });
    await expect(backBtn).toBeVisible();
    await backBtn.click();
    await expect(backBtn).toBeHidden();
  });

  test('supports keyboard anchor focus on #step-2', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/deep-dives/fixture-deep-dive/');

    const step2Anchor = page.locator('#step-2 a.deep-dive-step-anchor');
    await step2Anchor.focus();
    await step2Anchor.press('Enter');

    await expect(page.locator('#step-2')).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('.deep-dive-figure-wrap').first()).toHaveAttribute(
      'data-active-step',
      '2'
    );
  });

  test('disables transitions on figure and steps under prefers-reduced-motion: reduce', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/deep-dives/fixture-deep-dive/');

    const durations = await page.evaluate(() => {
      const fig = document.querySelector('.deep-dive-figure');
      const step = document.querySelector('.deep-dive-step');
      return {
        figure: fig ? getComputedStyle(fig).transitionDuration : null,
        step: step ? getComputedStyle(step).transitionDuration : null,
      };
    });

    expect(durations.figure).toBe('0s');
    expect(durations.step).toBe('0s');
  });

  test('fits 390px mobile viewport without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/deep-dives/fixture-deep-dive/');

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
