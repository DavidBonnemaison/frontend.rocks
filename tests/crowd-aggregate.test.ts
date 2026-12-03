import { describe, expect, it } from 'vitest';
import { aggregateReports } from '@/lib/crowd/aggregate';
import { CrowdAggregateSchema } from '@/lib/crowd/aggregate-schema';
import type { CrowdBrand, CrowdEngine, CrowdOs, ProofReport } from '@/lib/crowd/report-schema';
import type { ProofResults } from '@/lib/proof/results-schema';

const NOW = new Date('2026-12-03T02:00:00.000Z');

function makeReport(opts: {
  id: string;
  engine?: CrowdEngine;
  brand?: CrowdBrand;
  major?: number;
  os?: CrowdOs;
  mobile?: boolean;
  experimentId?: string;
  expectKey?: string;
  status?: 'pass' | 'fail' | 'error';
  observedHash?: string;
}): ProofReport {
  return {
    v: 1,
    reportId: opts.id,
    pageId: 'css-container-queries',
    client: {
      engine: opts.engine ?? 'webkit',
      brand: opts.brand ?? 'safari',
      major: opts.major ?? 26,
      os: opts.os ?? 'ios',
      mobile: opts.mobile ?? true,
    },
    results: [
      {
        experimentId: opts.experimentId ?? 'container-query-inline-size',
        expectKey: opts.expectKey ?? 'applies-at-480',
        status: opts.status ?? 'pass',
        observedHash: opts.observedHash ?? 'a'.repeat(64),
      },
    ],
  };
}

function makeOfficial(
  statusByEngine: Partial<Record<'chromium' | 'firefox' | 'webkit', 'pass' | 'fail'>>
): Pick<ProofResults, 'experiments'> {
  const perEngine: Record<string, { status: 'pass' | 'fail'; observed: { treatment: null; control: null }; presented: null; error: null }> = {};
  for (const [eng, status] of Object.entries(statusByEngine)) {
    if (status) {
      perEngine[eng] = {
        status,
        observed: { treatment: null, control: null },
        presented: null,
        error: null,
      };
    }
  }
  return {
    experiments: {
      'container-query-inline-size': {
        'applies-at-480': perEngine,
      },
    },
  };
}

describe('aggregateReports', () => {
  it('excludes reports older than 90 days and includes 90-day-old reports', () => {
    // 2026-12-03 minus 91 days = 2026-09-03; minus 90 days = 2026-09-04
    const reports = [
      { day: '2026-09-03', report: makeReport({ id: '00000000-0000-4000-8000-000000000001' }) },
      { day: '2026-09-04', report: makeReport({ id: '00000000-0000-4000-8000-000000000002' }) },
      { day: '2026-12-01', report: makeReport({ id: '00000000-0000-4000-8000-000000000003' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000004' }) },
    ];

    const agg = CrowdAggregateSchema.parse(
      aggregateReports(reports, makeOfficial({ webkit: 'pass' }), NOW)
    );
    const cell = agg.cells['container-query-inline-size#applies-at-480']['safari-26-ios'];
    expect(cell.reports).toBe(3);
    expect(cell.distinctDays).toBe(3);
    expect(cell.displayable).toBe(true);
    expect(cell.agreement).toBe(1);
    expect(cell.dominantObservedHash).toBe('a'.repeat(64));
  });

  it('sets displayable only when reports >= 3 and distinctDays >= 2', () => {
    const sameDayThree = [
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000001', brand: 'safari', major: 26, os: 'ios' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000002', brand: 'safari', major: 26, os: 'ios' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000003', brand: 'safari', major: 26, os: 'ios' }) },
    ];
    const twoReportsTwoDays = [
      { day: '2026-12-01', report: makeReport({ id: '00000000-0000-4000-8000-000000000004', brand: 'chrome', engine: 'chromium', major: 131, os: 'android' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000005', brand: 'chrome', engine: 'chromium', major: 131, os: 'android' }) },
    ];
    const threeReportsTwoDays = [
      { day: '2026-12-01', report: makeReport({ id: '00000000-0000-4000-8000-000000000006', brand: 'firefox', engine: 'gecko', major: 133, os: 'linux', status: 'pass' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000007', brand: 'firefox', engine: 'gecko', major: 133, os: 'linux', status: 'pass' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000008', brand: 'firefox', engine: 'gecko', major: 133, os: 'linux', status: 'fail', observedHash: 'b'.repeat(64) }) },
    ];

    const agg = aggregateReports(
      [...sameDayThree, ...twoReportsTwoDays, ...threeReportsTwoDays],
      makeOfficial({ chromium: 'pass', firefox: 'pass', webkit: 'pass' }),
      NOW
    );

    const row = agg.cells['container-query-inline-size#applies-at-480'];
    expect(row['safari-26-ios'].displayable).toBe(false);
    expect(row['chrome-131-android'].displayable).toBe(false);
    expect(row['firefox-133-linux'].displayable).toBe(true);
    expect(row['firefox-133-linux'].agreement).toBeCloseTo(2 / 3);
    expect(row['firefox-133-linux'].dominantObservedHash).toBe('a'.repeat(64));
  });

  it('lists a disagreement when >= 5 reports of the same major over >= 2 days contradict official at >= 80%', () => {
    const reports = [
      { day: '2026-12-01', report: makeReport({ id: '00000000-0000-4000-8000-000000000001', engine: 'gecko', brand: 'firefox', major: 133, os: 'linux', status: 'fail' }) },
      { day: '2026-12-01', report: makeReport({ id: '00000000-0000-4000-8000-000000000002', engine: 'gecko', brand: 'firefox', major: 133, os: 'windows', status: 'fail' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000003', engine: 'gecko', brand: 'firefox', major: 133, os: 'macos', status: 'fail' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000004', engine: 'gecko', brand: 'firefox', major: 133, os: 'android', status: 'fail' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000005', engine: 'gecko', brand: 'firefox', major: 133, os: 'linux', status: 'pass' }) },
    ];

    // 4/5 = 80% fail vs official firefox pass -> listed!
    const agg = aggregateReports(reports, makeOfficial({ firefox: 'pass' }), NOW);
    expect(agg.disagreements).toEqual([
      {
        experimentId: 'container-query-inline-size',
        expectKey: 'applies-at-480',
        engine: 'gecko',
        major: 133,
        officialStatus: 'pass',
        readerMajority: 'fail',
        reports: 5,
      },
    ]);
  });

  it('does not list a disagreement with only 4 reports', () => {
    const reports = [
      { day: '2026-12-01', report: makeReport({ id: '00000000-0000-4000-8000-000000000001', engine: 'chromium', brand: 'chrome', major: 131, status: 'fail' }) },
      { day: '2026-12-01', report: makeReport({ id: '00000000-0000-4000-8000-000000000002', engine: 'chromium', brand: 'chrome', major: 131, status: 'fail' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000003', engine: 'chromium', brand: 'chrome', major: 131, status: 'fail' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000004', engine: 'chromium', brand: 'chrome', major: 131, status: 'fail' }) },
    ];
    const agg = aggregateReports(reports, makeOfficial({ chromium: 'pass' }), NOW);
    expect(agg.disagreements).toEqual([]);
  });

  it('does not list a disagreement when 5 reports are split across 3 different majors', () => {
    const reports = [
      { day: '2026-12-01', report: makeReport({ id: '00000000-0000-4000-8000-000000000001', engine: 'chromium', brand: 'chrome', major: 129, status: 'fail' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000002', engine: 'chromium', brand: 'chrome', major: 129, status: 'fail' }) },
      { day: '2026-12-01', report: makeReport({ id: '00000000-0000-4000-8000-000000000003', engine: 'chromium', brand: 'chrome', major: 130, status: 'fail' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000004', engine: 'chromium', brand: 'chrome', major: 130, status: 'fail' }) },
      { day: '2026-12-02', report: makeReport({ id: '00000000-0000-4000-8000-000000000005', engine: 'chromium', brand: 'chrome', major: 131, status: 'fail' }) },
    ];
    const agg = aggregateReports(reports, makeOfficial({ chromium: 'pass' }), NOW);
    expect(agg.disagreements).toEqual([]);
  });

  it('does not list a disagreement when reports are 20 days old (outside 14-day window)', () => {
    // 2026-12-03 minus 20 days = 2026-11-13
    const reports = [
      { day: '2026-11-12', report: makeReport({ id: '00000000-0000-4000-8000-000000000001', engine: 'webkit', brand: 'safari', major: 26, status: 'fail' }) },
      { day: '2026-11-12', report: makeReport({ id: '00000000-0000-4000-8000-000000000002', engine: 'webkit', brand: 'safari', major: 26, status: 'fail' }) },
      { day: '2026-11-13', report: makeReport({ id: '00000000-0000-4000-8000-000000000003', engine: 'webkit', brand: 'safari', major: 26, status: 'fail' }) },
      { day: '2026-11-13', report: makeReport({ id: '00000000-0000-4000-8000-000000000004', engine: 'webkit', brand: 'safari', major: 26, status: 'fail' }) },
      { day: '2026-11-13', report: makeReport({ id: '00000000-0000-4000-8000-000000000005', engine: 'webkit', brand: 'safari', major: 26, status: 'fail' }) },
    ];
    const agg = aggregateReports(reports, makeOfficial({ webkit: 'pass' }), NOW);
    // Still counted in 90-day cell, but NOT in 14-day disagreements.
    expect(agg.cells['container-query-inline-size#applies-at-480']['safari-26-ios'].reports).toBe(5);
    expect(agg.disagreements).toEqual([]);
  });
});
