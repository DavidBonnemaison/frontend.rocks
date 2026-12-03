import type { CrowdAggregate, CrowdCell } from './aggregate-schema';

const BRAND_LABELS: Record<string, string> = {
  chrome: 'Chrome',
  edge: 'Edge',
  opera: 'Opera',
  'samsung-internet': 'Samsung Internet',
  brave: 'Brave',
  firefox: 'Firefox',
  safari: 'Safari',
  other: 'Other',
};

const OS_LABELS: Record<string, string> = {
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
  android: 'Android',
  ios: 'iOS',
  chromeos: 'ChromeOS',
  other: 'Other',
};

/**
 * Formats a crowd browser key (`${brand}-${major}-${os}`) into a human-readable label,
 * e.g. `safari-26-ios` -> `Safari 26 · iOS`, `samsung-internet-25-android` -> `Samsung Internet 25 · Android`.
 */
export function formatBrowserKey(browserKey: string): string {
  const parts = browserKey.split('-');
  if (parts.length < 3) return browserKey;
  const os = parts[parts.length - 1];
  const major = parts[parts.length - 2];
  const brand = parts.slice(0, -2).join('-');
  const brandLabel = BRAND_LABELS[brand] ?? brand;
  const osLabel = OS_LABELS[os] ?? os;
  return `${brandLabel} ${major} · ${osLabel}`;
}

export interface FormattedCrowdCell {
  text: string;
  tone: 'pass' | 'fail' | 'mixed' | 'error';
  title: string;
}

export function formatCrowdCellStatus(cell: CrowdCell): FormattedCrowdCell {
  const title = `${cell.reports} reports over ${cell.distinctDays} days (${cell.pass} pass, ${cell.fail} fail, ${cell.error} error)`;
  if (cell.agreement < 0.8) {
    return { text: 'mixed', tone: 'mixed', title };
  }
  if (cell.pass >= cell.fail && cell.pass >= cell.error) {
    return { text: '✓', tone: 'pass', title };
  }
  if (cell.fail >= cell.pass && cell.fail >= cell.error) {
    return { text: '✗', tone: 'fail', title };
  }
  return { text: '!', tone: 'error', title };
}

export interface ReaderCoverageSummary {
  windowDays: number;
  totalReports: number;
  distinctDisplayableBrowsers: number;
  topCombinations: Array<{
    browserKey: string;
    label: string;
    reports: number;
  }>;
}

export function summarizeCrowdCoverage(aggregate: CrowdAggregate | null): ReaderCoverageSummary {
  if (!aggregate) {
    return {
      windowDays: 90,
      totalReports: 0,
      distinctDisplayableBrowsers: 0,
      topCombinations: [],
    };
  }

  let totalReports = 0;
  const displayableTotals = new Map<string, number>();

  for (const byBrowser of Object.values(aggregate.cells)) {
    for (const [browserKey, cell] of Object.entries(byBrowser)) {
      totalReports += cell.reports;
      if (cell.displayable) {
        displayableTotals.set(browserKey, (displayableTotals.get(browserKey) ?? 0) + cell.reports);
      }
    }
  }

  const topCombinations = [...displayableTotals.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([browserKey, reports]) => ({
      browserKey,
      label: formatBrowserKey(browserKey),
      reports,
    }));

  return {
    windowDays: aggregate.windowDays,
    totalReports,
    distinctDisplayableBrowsers: displayableTotals.size,
    topCombinations,
  };
}
