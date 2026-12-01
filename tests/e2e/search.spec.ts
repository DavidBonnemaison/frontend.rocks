import { test, expect } from './fixtures';

interface SearchIndexEntry {
  kind: string;
  id: string;
  title: string;
  subtitle: string;
  href: string;
  badge: string;
}

test.describe('Command palette and search index', () => {
  test('opens on Control+K, navigates on Enter for matching concept, and shows empty message on zero matches', async ({
    page,
  }) => {
    await page.route('**/search-index.json', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            kind: 'concept',
            id: 'css-stacking-context',
            title: 'CSS Stacking Context',
            subtitle: 'Hierarchical paint-order isolation.',
            href: '/concepts/css-stacking-context/',
            keywords: 'z-index stacking',
            searchText: 'css stacking context z-index',
            badge: 'Concept',
            domain: 'css-layout',
            inDegree: 5,
          },
        ]),
      }),
    );

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });

    await page.keyboard.press('Control+k');
    const dialog = page.locator('dialog.cmdk-dialog[open]');
    await expect(dialog).toBeVisible();

    const combobox = dialog.getByRole('combobox');
    await combobox.fill('xyznonexistentquery');
    await expect(
      dialog.getByText('No match. Try a symptom, an API name, or an error message.'),
    ).toBeVisible();

    await combobox.fill('stacking');
    await expect(dialog.getByRole('option', { name: /CSS Stacking Context/i })).toBeVisible();

    await combobox.press('Enter');
    await page.waitForURL('**/concepts/css-stacking-context/');
  });

  test('keeps the search items out of the home page HTML payload', async ({ request }) => {
    const res = await request.get('/');
    expect(res.status()).toBe(200);
    const html = await res.text();

    expect(html).not.toContain('"searchItems"');
    expect(html).not.toContain('"searchText"');
    expect(html).not.toContain('zindex-9999-tooltip-war#lab');
  });

  test('lazy-loads /search-index.json once, caches it, and contains no /digest/ entries @smoke', async ({
    page,
    request,
  }) => {
    let searchIndexRequests = 0;
    page.on('request', (req) => {
      if (req.url().endsWith('/search-index.json')) {
        searchIndexRequests += 1;
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });

    expect(searchIndexRequests).toBe(0);

    await page.keyboard.press('Control+k');
    const dialog = page.locator('dialog.cmdk-dialog[open]');
    await expect(dialog).toBeVisible();

    const combobox = dialog.getByRole('combobox');
    await expect(combobox).toBeVisible();
    await combobox.fill('Double Payment');
    await expect(
      dialog.getByText('No match. Try a symptom, an API name, or an error message.'),
    ).toBeVisible();
    expect(searchIndexRequests).toBe(1);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    await page.getByTestId('cmdk-trigger').click();
    await expect(dialog).toBeVisible();
    expect(searchIndexRequests).toBe(1);

    const indexRes = await request.get('/search-index.json');
    expect(indexRes.status()).toBe(200);
    const items = (await indexRes.json()) as SearchIndexEntry[];
    expect(items.some((item) => item.href.includes('/digest/'))).toBe(false);
    expect(items.some((item) => item.kind === 'agent' && item.href === '/for-agents/')).toBe(true);
  });
});
