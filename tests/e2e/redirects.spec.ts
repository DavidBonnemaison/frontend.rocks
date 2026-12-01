import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from './fixtures';

const DIST_DIR = path.join(process.cwd(), 'dist');

interface RedirectRule {
  from: string;
  to: string;
  status: number;
}

function parseRedirectsFile(): RedirectRule[] {
  const filePath = path.join(DIST_DIR, '_redirects');
  expect(fs.existsSync(filePath), 'dist/_redirects must exist').toBe(true);
  const raw = fs.readFileSync(filePath, 'utf-8');
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => {
      const [from, to, statusStr] = line.split(/\s+/);
      return { from, to, status: Number(statusStr) };
    });
}

test.describe('Redirects and 404 page', () => {
  test('compiles 301/302 rules for moved routes, targets exist, and old routes are removed from dist/', () => {
    const rules = parseRedirectsFile();
    const byFrom = new Map(rules.map((r) => [r.from, r]));

    const expected: Array<{ base: string; to: string; status: number }> = [
      { base: '/graph', to: '/map/', status: 301 },
      { base: '/index-list', to: '/concepts/', status: 301 },
      { base: '/obsolescence', to: '/platform/baseline/', status: 301 },
      { base: '/digest', to: '/platform/', status: 302 },
      { base: '/agents', to: '/for-agents/', status: 301 },
    ];

    for (const item of expected) {
      expect(byFrom.get(item.base), `Rule for ${item.base}`).toEqual({
        from: item.base,
        to: item.to,
        status: item.status,
      });
      expect(byFrom.get(`${item.base}/*`), `Wildcard rule for ${item.base}/*`).toEqual({
        from: `${item.base}/*`,
        to: item.to,
        status: item.status,
      });

      const oldDir = path.join(DIST_DIR, item.base.replace(/^\//, ''));
      expect(fs.existsSync(oldDir), `Old route ${oldDir} must not exist in dist/`).toBe(false);

      const targetHtml = path.join(DIST_DIR, item.to.replace(/^\//, ''), 'index.html');
      expect(fs.existsSync(targetHtml), `Target ${targetHtml} must exist in dist/`).toBe(true);
    }
  });

  test('renders custom 404.html with expected heading and noindex metadata', async ({ page }) => {
    const notFoundFile = path.join(DIST_DIR, '404.html');
    expect(fs.existsSync(notFoundFile), 'dist/404.html must exist').toBe(true);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/404.html', { waitUntil: 'networkidle' });

    await expect(
      page.getByRole('heading', { level: 1, name: /This page never made it to paint/i }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
  });
});
