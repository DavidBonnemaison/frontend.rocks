import { test, expect } from './fixtures';

async function collectViewTransitionNames(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const counts: Record<string, number> = {};
    for (const el of document.querySelectorAll('*')) {
      const name = getComputedStyle(el).viewTransitionName;
      if (name && name !== 'none') {
        counts[name] = (counts[name] ?? 0) + 1;
      }
    }
    return counts;
  });
}

test.describe('Cross-document View Transitions', () => {
  for (const route of ['/', '/concepts/', '/autopsies/', '/concepts/browser-rendering-pipeline/']) {
    test(`has strictly unique view-transition-name values on ${route}`, async ({ page }) => {
      await page.goto(route);
      const counts = await collectViewTransitionNames(page);
      expect(Object.keys(counts).length).toBeGreaterThan(0);

      const duplicates = Object.entries(counts).filter(([, n]) => n > 1);
      expect(duplicates, `Duplicate view-transition-name on ${route}`).toEqual([]);
    });
  }

  test('disables cross-document @view-transition under prefers-reduced-motion: reduce', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    const activeNavigation = await page.evaluate(() => {
      let effectiveNav: string | null = null;

      function walkRules(rules: CSSRuleList) {
        for (const rule of Array.from(rules)) {
          if ('cssRules' in rule && (rule as CSSGroupingRule).cssRules) {
            if (rule instanceof CSSMediaRule) {
              if (!window.matchMedia(rule.conditionText).matches) continue;
            }
            walkRules((rule as CSSGroupingRule).cssRules);
          } else if (rule.cssText.trim().startsWith('@view-transition')) {
            const match = /navigation\s*:\s*([a-z]+)/i.exec(rule.cssText);
            if (match) effectiveNav = match[1].toLowerCase();
          }
        }
      }

      for (const sheet of Array.from(document.styleSheets)) {
        try {
          walkRules(sheet.cssRules);
        } catch {
          // ignore cross-origin sheets
        }
      }
      return effectiveNav;
    });

    expect(activeNavigation === null || activeNavigation === 'none').toBe(true);
  });
});
