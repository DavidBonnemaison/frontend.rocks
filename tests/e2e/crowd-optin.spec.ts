import { test, expect } from './fixtures';
import { ProofReportSchema } from '../../src/lib/crowd/report-schema';

const READER_REPORTS_NOTICE =
  "Reports sent by readers' browsers. They are not part of the official proof and never change a claim's status.";

test.describe('Crowd opt-in, Reader reports tab, /proof coverage, and /privacy', () => {
  test('opt-in sends nothing until checked + clicked, preview equals body, no extra analytics event, and localStorage only set when Remember is checked', async ({
    page,
  }) => {
    const sentRequests: Array<{ body: string; method: string }> = [];

    await page.route('**/api/proof-reports', async (route) => {
      const req = route.request();
      sentRequests.push({
        method: req.method(),
        body: req.postData() ?? '',
      });
      await route.fulfill({ status: 204 });
    });

    await page.addInitScript(() => {
      window.localStorage.setItem('fr-analytics-debug', '1');
      window.localStorage.removeItem('fr-crowd-optin');
    });

    await page.goto('/dev/components/', { waitUntil: 'networkidle' });
    const demo = page.getByTestId('crowd-demo');
    await demo.scrollIntoViewIfNeeded();

    const runBtn = demo.getByTestId('run-proofs-button');
    await runBtn.click();

    await expect(demo.getByTestId('run-proofs-result')).toBeVisible({ timeout: 30_000 });
    const optIn = demo.getByTestId('crowd-optin');
    await expect(optIn).toBeVisible();

    // Without checking opt-in, zero requests are sent and Send button is not rendered.
    expect(sentRequests).toHaveLength(0);
    await expect(optIn.getByTestId('crowd-send-button')).toHaveCount(0);

    // Open "What is sent?" disclosure and capture exact JSON preview.
    await optIn.getByTestId('crowd-what-is-sent').click();
    const preview = optIn.getByTestId('crowd-payload-preview');
    await expect(preview).toBeVisible();
    const previewText = await preview.textContent();
    expect(previewText).toBeTruthy();

    // Check opt-in (without checking "Remember my choice") and click Send.
    await optIn.getByTestId('crowd-optin-checkbox').check();
    const sendBtn = optIn.getByTestId('crowd-send-button');
    await expect(sendBtn).toBeVisible();
    await sendBtn.click();

    await expect(optIn.getByTestId('crowd-send-status')).toContainText('Report sent anonymously');
    expect(sentRequests).toHaveLength(1);
    expect(sentRequests[0].method).toBe('POST');

    // Exact byte-for-byte parity between preview and sent body.
    expect(sentRequests[0].body).toBe(previewText);

    // Payload validates ProofReportSchema.
    const parsed = ProofReportSchema.parse(JSON.parse(sentRequests[0].body));
    expect(parsed.v).toBe(1);
    expect(parsed.pageId).toBe('css-container-queries');
    expect(parsed.results.length).toBeGreaterThan(0);

    // Without checking "Remember my choice", fr-crowd-optin is NOT stored.
    const storedBefore = await page.evaluate(() => window.localStorage.getItem('fr-crowd-optin'));
    expect(storedBefore).toBeNull();

    // Checking "Remember my choice" stores fr-crowd-optin = 'yes'.
    await optIn.getByTestId('crowd-remember-checkbox').check();
    const storedAfter = await page.evaluate(() => window.localStorage.getItem('fr-crowd-optin'));
    expect(storedAfter).toBe('yes');

    // Only the single proof_run_in_browser event was emitted (no second event on send).
    const events = await page.evaluate(() => {
      const win = window as Window & { __frAnalyticsDebug?: Array<{ path: string }> };
      return win.__frAnalyticsDebug ?? [];
    });
    const runEvents = events.filter((e) => e.path.startsWith('proof_run_in_browser'));
    expect(runEvents).toHaveLength(1);
    expect(events.some((e) => /crowd|report/i.test(e.path))).toBe(false);
  });

  test('Reader reports tab renders only displayable cells, fixed notice, and confines Safari to Reader reports and Support', async ({
    page,
  }) => {
    const matrixRequests: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/api/crowd-matrix')) matrixRequests.push(req.url());
    });

    await page.goto('/dev/components/', { waitUntil: 'networkidle' });
    const demo = page.getByTestId('crowd-demo');
    await demo.scrollIntoViewIfNeeded();

    const readerTab = demo.getByTestId('proof-tab-reader');
    await expect(readerTab).toBeVisible();
    await readerTab.click();

    const readerPanel = demo.getByTestId('reader-reports-panel');
    await expect(readerPanel).toBeVisible();
    await expect(readerPanel.getByTestId('reader-reports-notice')).toHaveText(READER_REPORTS_NOTICE);
    await expect(readerPanel).toContainText('Safari 26 · iOS');
    await expect(readerPanel).toContainText('Chrome 131 · Android');
    await expect(readerPanel).not.toContainText('Opera 115');
    await expect(readerPanel.getByTestId('reader-reports-hidden-count')).toContainText(
      '2 more reports on browsers with too few reports to show'
    );

    // Zero live calls to /api/crowd-matrix.
    expect(matrixRequests).toHaveLength(0);

    // Verify "Safari" does not appear anywhere outside reader-reports-panel and Support containers.
    const safariOutsideAllowed = await page.evaluate(() => {
      const clone = document.body.cloneNode(true) as HTMLElement;
      for (const el of clone.querySelectorAll(
        'script, style, noscript, [data-testid="reader-reports-panel"], [data-testid="support"], .support-badge, .support-table, .support-sentence'
      )) {
        el.remove();
      }
      return /\bSafari\b/.test(clone.textContent ?? '');
    });
    expect(safariOutsideAllowed).toBe(false);
  });

  test('/proof renders Reader coverage section without live /api/crowd-matrix calls', async ({
    page,
  }) => {
    const matrixRequests: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/api/crowd-matrix')) matrixRequests.push(req.url());
    });

    await page.goto('/proof/', { waitUntil: 'networkidle' });
    const section = page.getByTestId('reader-coverage');
    await expect(section).toBeVisible();
    await expect(section.locator('[data-stat="crowd-total-reports"]')).toBeVisible();
    await expect(section.locator('[data-stat="crowd-displayable-browsers"]')).toBeVisible();
    expect(matrixRequests).toHaveLength(0);
  });

  test('/privacy/ renders all required sections, schema field list, and privacy-request form', async ({
    page,
  }) => {
    await page.goto('/privacy/', { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Analytics' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Reader reports' })).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Paste your bug and MCP' })
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Local preference' })).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Contact and requests' })
    ).toBeVisible();

    const fieldList = page.getByTestId('privacy-report-fields');
    await expect(fieldList).toBeVisible();
    await expect(fieldList).toContainText('observedHash');
    await expect(fieldList).toContainText('client.major');

    const form = page.getByTestId('privacy-request-form');
    await expect(form).toBeVisible();
    await expect(form.locator('[name="request-type"]')).toBeVisible();
    await expect(form.locator('[name="submission-code"]')).toBeVisible();
    await expect(form.locator('[name="message"]')).toBeVisible();
    await expect(form.locator('[name="reply-to"]')).toBeVisible();
  });
});
