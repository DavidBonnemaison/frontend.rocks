import { test, expect } from './fixtures';

test.describe('Keyboard navigation and focus visibility', () => {
  test('Tab order from top of homepage reaches header controls, secondary bar, and hero input with visible focus', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const expectedSequence = [
      { label: 'skip link', match: (info: FocusInfo) => info.className.includes('skip-link') },
      { label: 'logo', match: (info: FocusInfo) => info.className.includes('site-brand') },
      { label: 'Learn', match: (info: FocusInfo) => info.text.includes('Learn') },
      { label: 'Debug', match: (info: FocusInfo) => info.text.includes('Debug') },
      { label: 'Platform', match: (info: FocusInfo) => info.text.includes('Platform') },
      { label: 'Search', match: (info: FocusInfo) => info.className.includes('site-search-trigger') },
      {
        label: 'Theme toggle',
        match: (info: FocusInfo) =>
          info.ariaLabel.toLowerCase().includes('theme') ||
          info.ariaLabel.toLowerCase().includes('dark') ||
          info.ariaLabel.toLowerCase().includes('light') ||
          info.role === 'switch' ||
          info.className.includes('theme-toggle'),
      },
      { label: 'Proof tab', match: (info: FocusInfo) => info.href.endsWith('/proof/') },
      { label: 'RSS tab', match: (info: FocusInfo) => info.href.endsWith('/rss.xml') },
      { label: 'For agents tab', match: (info: FocusInfo) => info.href.endsWith('/for-agents/') },
      {
        label: "What's broken? input",
        match: (info: FocusInfo) => info.tag === 'INPUT' && info.role === 'combobox',
      },
    ];

    type FocusInfo = {
      tag: string;
      text: string;
      className: string;
      href: string;
      ariaLabel: string;
      role: string;
      outlineStyle: string;
    };

    for (const step of expectedSequence) {
      await page.keyboard.press('Tab');
      const info: FocusInfo = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el) {
          return {
            tag: '',
            text: '',
            className: '',
            href: '',
            ariaLabel: '',
            role: '',
            outlineStyle: 'none',
          };
        }
        const ownOutline = getComputedStyle(el).outlineStyle;
        const wrapper = el.closest('.search-field');
        const wrapperOutline = wrapper ? getComputedStyle(wrapper).outlineStyle : 'none';
        return {
          tag: el.tagName,
          text: (el.textContent ?? '').trim(),
          className: typeof el.className === 'string' ? el.className : '',
          href: el.getAttribute('href') ?? '',
          ariaLabel: el.getAttribute('aria-label') ?? '',
          role: el.getAttribute('role') ?? '',
          outlineStyle: ownOutline !== 'none' ? ownOutline : wrapperOutline,
        };
      });

      expect(
        step.match(info),
        `Expected focus on "${step.label}", got ${JSON.stringify(info)}`
      ).toBe(true);
      expect(
        info.outlineStyle,
        `Focus outline must be visible on "${step.label}"`
      ).not.toBe('none');
    }
  });

  test('no ancestor of .sidenote sets content-visibility other than visible', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/dev/components/');

    const violations = await page.evaluate(() => {
      const bad: string[] = [];
      for (const note of document.querySelectorAll('.sidenote')) {
        let cur = note.parentElement;
        while (cur) {
          const cv = getComputedStyle(cur).contentVisibility;
          if (cv && cv !== 'visible') {
            bad.push(`${cur.tagName}.${cur.className}: content-visibility=${cv}`);
          }
          cur = cur.parentElement;
        }
      }
      return bad;
    });

    expect(violations).toEqual([]);
  });
});
