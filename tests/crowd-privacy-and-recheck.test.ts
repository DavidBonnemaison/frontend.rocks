import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PrivacyRequestForm } from '@/components/privacy/PrivacyRequestForm';
import { ProofPanel } from '@/components/proof/ProofPanel';
import { READER_REPORTS_NOTICE } from '@/components/proof/ReaderReportsTable';
import PrivacyPage from '@/app/(site)/privacy/page';
import type { CrowdAggregate, CrowdDisagreement } from '@/lib/crowd/aggregate-schema';
import {
  recheckDisagreements,
  selectDueDisagreements,
  type RecheckHistoryRecord,
} from '@/lib/crowd/disagreement-recheck';
import { formatBrowserKey, summarizeCrowdCoverage } from '@/lib/crowd/format';
import {
  ProofReportClientSchema,
  ProofReportSchema,
  ReportResultSchema,
} from '@/lib/crowd/report-schema';
import type { PageProofSummary } from '@/lib/proof/page-proof.types';

function extractFieldNamesFromHtml(html: string): string[] {
  const names = new Set<string>();
  const re = /<(?:input|select|textarea)\b[^>]*\bname="([^"]+)"/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    names.add(match[1]);
  }
  return [...names].sort();
}

describe('Reader reports rendering (US-49.5)', () => {
  const sampleSummary: PageProofSummary = {
    pageId: 'css-container-queries',
    effectiveStatus: 'proven',
    degradedSince: null,
    unverifiedOn: null,
    total: 1,
    byStatus: { pending: 0, proven: 1, diverges: 0, failed: 0, stale: 0 },
    byType: { observable: 1, normative: 0, implementation: 0, support: 0, measured: 0, derived: 0 },
    engines: { chromium: '143.0', firefox: '145.0', webkit: '26.0' },
    lastCheckedAt: '2026-12-03T02:00:00.000Z',
    rows: [
      {
        claimId: 'css-container-queries/applies-at-container-width',
        slug: 'applies-at-container-width',
        type: 'observable',
        statement: 'Size container queries match against the container inline size.',
        status: 'proven',
        engines: { chromium: 'pass', firefox: 'pass', webkit: 'pass' },
        proofKind: 'experiment',
        proofHref: '/claims/css-container-queries/applies-at-container-width/',
        externalHref: null,
        checkedAt: '2026-12-03T02:00:00.000Z',
      },
    ],
    hasExperiments: true,
    experimentIds: ['container-query-inline-size'],
  };

  const fixtureCrowd: CrowdAggregate = {
    schemaVersion: 1,
    generatedAt: '2026-12-03T02:00:00.000Z',
    windowDays: 90,
    cells: {
      'container-query-inline-size#applies-at-480': {
        'safari-26-ios': {
          reports: 5,
          distinctDays: 3,
          pass: 5,
          fail: 0,
          error: 0,
          dominantObservedHash: 'a'.repeat(64),
          agreement: 1,
          displayable: true,
        },
        'chrome-131-android': {
          reports: 4,
          distinctDays: 2,
          pass: 2,
          fail: 2,
          error: 0,
          dominantObservedHash: 'a'.repeat(64),
          agreement: 0.5,
          displayable: true,
        },
        'opera-115-windows': {
          reports: 2,
          distinctDays: 1,
          pass: 2,
          fail: 0,
          error: 0,
          dominantObservedHash: 'a'.repeat(64),
          agreement: 1,
          displayable: false,
        },
      },
    },
    disagreements: [],
  };

  it('renders only displayable cells, fixed notice, mixed status, and hidden count', () => {
    const html = renderToStaticMarkup(
      React.createElement(ProofPanel, { summary: sampleSummary, crowd: fixtureCrowd })
    );

    expect(html).toContain('data-testid="proof-tab-reader"');
    expect(html).toContain(READER_REPORTS_NOTICE.replace(/'/g, '&#x27;'));
    expect(html).toContain('Safari 26 · iOS');
    expect(html).toContain('Chrome 131 · Android');
    expect(html).not.toContain('Opera 115');
    expect(html).toContain('mixed');
    expect(html).toContain('2 more reports on browsers with too few reports to show');
  });

  it('formats browser keys with hyphenated brands and summarizes coverage', () => {
    expect(formatBrowserKey('samsung-internet-25-android')).toBe('Samsung Internet 25 · Android');
    expect(formatBrowserKey('safari-26-ios')).toBe('Safari 26 · iOS');

    const cov = summarizeCrowdCoverage(fixtureCrowd);
    expect(cov.totalReports).toBe(11);
    expect(cov.distinctDisplayableBrowsers).toBe(2);
    expect(cov.topCombinations[0]).toEqual({
      browserKey: 'safari-26-ios',
      label: 'Safari 26 · iOS',
      reports: 5,
    });
  });
});

describe('Privacy page and Netlify Forms parity (US-49.6)', () => {
  it('generates the /privacy/ field list directly from ProofReportSchema keys', () => {
    const html = renderToStaticMarkup(React.createElement(PrivacyPage));
    const renderedFields = [...html.matchAll(/data-field="([^"]+)"/g)].map((m) => m[1]);

    const expectedFields: string[] = [];
    for (const key of Object.keys(ProofReportSchema.shape)) {
      expectedFields.push(key);
      if (key === 'client') {
        for (const ck of Object.keys(ProofReportClientSchema.shape)) {
          expectedFields.push(`client.${ck}`);
        }
      } else if (key === 'results') {
        for (const rk of Object.keys(ReportResultSchema.shape)) {
          expectedFields.push(`results[].${rk}`);
        }
      }
    }

    expect(renderedFields).toEqual(expectedFields);
  });

  it('matches all field names between public/__forms.html and PrivacyRequestForm.tsx', () => {
    const staticFormHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'public', '__forms.html'),
      'utf-8'
    );
    const componentHtml = renderToStaticMarkup(React.createElement(PrivacyRequestForm));

    const staticNames = extractFieldNamesFromHtml(staticFormHtml);
    const componentNames = extractFieldNamesFromHtml(componentHtml);

    expect(staticNames).toEqual([
      'bot-field',
      'form-name',
      'message',
      'reply-to',
      'request-type',
      'submission-code',
    ]);
    expect(componentNames).toEqual(staticNames);
  });
});

describe('Nightly disagreement re-verification (US-49.6)', () => {
  const disagreement: CrowdDisagreement = {
    experimentId: 'container-query-inline-size',
    expectKey: 'applies-at-480',
    engine: 'gecko',
    major: 133,
    officialStatus: 'pass',
    readerMajority: 'fail',
    reports: 6,
  };

  it('runs each due disagreement 3 times and tags history with trigger: reader-disagreement', async () => {
    const runner = vi.fn(async () => 'pass' as const);
    const now = new Date('2026-12-03T02:17:00.000Z');
    const records = await recheckDisagreements([disagreement], [], runner, now);

    expect(runner).toHaveBeenCalledTimes(3);
    expect(runner).toHaveBeenCalledWith('container-query-inline-size', 'applies-at-480', 'firefox');
    expect(records).toHaveLength(1);
    expect(records[0]).toEqual({
      kind: 'recheck',
      trigger: 'reader-disagreement',
      at: '2026-12-03T02:17:00.000Z',
      experimentId: 'container-query-inline-size',
      expectKey: 'applies-at-480',
      engine: 'firefox',
      major: 133,
      officialStatus: 'pass',
      readerMajority: 'fail',
      runs: ['pass', 'pass', 'pass'],
      confirmedOfficial: true,
      contradictedOfficial: false,
    });
  });

  it('skips disagreements already rechecked within 7 days and allows them after 7 days', () => {
    const prior: RecheckHistoryRecord = {
      kind: 'recheck',
      trigger: 'reader-disagreement',
      at: '2026-12-01T02:17:00.000Z',
      experimentId: 'container-query-inline-size',
      expectKey: 'applies-at-480',
      engine: 'firefox',
      major: 133,
      officialStatus: 'pass',
      readerMajority: 'fail',
      runs: ['pass', 'pass', 'pass'],
      confirmedOfficial: true,
      contradictedOfficial: false,
    };

    // 6 days later -> still within 7-day cooldown
    expect(
      selectDueDisagreements([disagreement], [prior], new Date('2026-12-07T02:16:59.000Z'))
    ).toEqual([]);

    // 7 days later -> eligible again
    expect(
      selectDueDisagreements([disagreement], [prior], new Date('2026-12-08T02:17:00.000Z'))
    ).toHaveLength(1);
  });
});
