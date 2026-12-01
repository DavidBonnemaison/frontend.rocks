import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  checkPerfBudgets,
  formatBudgetReport,
  PerfBudgetsSchema,
  type PerfBudgetsConfig,
} from '../scripts/perf/check-budgets';

const tempDirs: string[] = [];

function makeTempDist(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fr-perf-budgets-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const TEST_CONFIG: PerfBudgetsConfig = {
  schemaVersion: 1,
  pages: {
    default: {
      initialJsGzipKB: 2,
      cssGzipKB: 2,
      htmlGzipKB: 5,
      preloadedFonts: 2,
    },
    '/map/': {
      initialJsGzipKB: 10,
    },
  },
  lab: {
    maxEventDurationMs: 200,
    cpuThrottling: 4,
  },
};

function makeIncompressibleString(bytes: number): string {
  // Deterministic pseudo-random printable ASCII so gzip cannot shrink it below threshold
  let x = 0x12345678;
  const chars: string[] = [];
  for (let i = 0; i < bytes; i++) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    chars.push(String.fromCharCode(33 + (Math.abs(x) % 90)));
  }
  return chars.join('');
}

describe('perf-budgets', () => {
  it('validates the committed perf-budgets.json', () => {
    const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'perf-budgets.json'), 'utf-8'));
    const parsed = PerfBudgetsSchema.parse(raw);
    expect(parsed.pages.default.initialJsGzipKB).toBeLessThanOrEqual(110);
    expect(parsed.pages['/map/']?.initialJsGzipKB).toBeLessThanOrEqual(150);
    expect(parsed.lab.maxEventDurationMs).toBe(200);
    expect(parsed.lab.cpuThrottling).toBe(4);
  });

  it('passes when pages stay under budgets and fails when a page exceeds JS or font limits', () => {
    const dist = makeTempDist();
    fs.mkdirSync(path.join(dist, '_next', 'static'), { recursive: true });
    fs.mkdirSync(path.join(dist, 'map'), { recursive: true });
    fs.mkdirSync(path.join(dist, 'heavy'), { recursive: true });

    fs.writeFileSync(path.join(dist, '_next', 'static', 'small.js'), 'console.log("ok");');
    fs.writeFileSync(path.join(dist, '_next', 'static', 'app.css'), 'body{color:#000}');
    fs.writeFileSync(
      path.join(dist, '_next', 'static', 'heavy.js'),
      `window.__x = "${makeIncompressibleString(5000)}";`
    );

    fs.writeFileSync(
      path.join(dist, 'index.html'),
      '<!doctype html><html><head><link rel="preload" as="font" href="/f1.woff2"><link rel="stylesheet" href="/_next/static/app.css"><script src="/_next/static/small.js"></script></head><body>ok</body></html>'
    );
    fs.writeFileSync(
      path.join(dist, 'map', 'index.html'),
      '<!doctype html><html><head><script src="/_next/static/heavy.js"></script></head><body>map</body></html>'
    );
    fs.writeFileSync(
      path.join(dist, 'heavy', 'index.html'),
      '<!doctype html><html><head><link rel="preload" as="font" href="/a.woff2"><link rel="preload" as="font" href="/b.woff2"><link rel="preload" as="font" href="/c.woff2"><script src="/_next/static/heavy.js"></script></head><body>heavy</body></html>'
    );

    const summary = checkPerfBudgets(dist, TEST_CONFIG);
    expect(summary.ok).toBe(false);

    const home = summary.pages.find((p) => p.route === '/')!;
    const map = summary.pages.find((p) => p.route === '/map/')!;
    const heavy = summary.pages.find((p) => p.route === '/heavy/')!;

    expect(home.violations).toEqual([]);
    expect(map.violations).toEqual([]);
    expect(heavy.violations.some((v) => v.includes('JS'))).toBe(true);
    expect(heavy.violations.some((v) => v.includes('preloaded fonts 3 > 2'))).toBe(true);

    const md = formatBudgetReport(summary);
    expect(md).toContain('# Performance Budgets Report');
    expect(md).toContain('`/heavy/`');
  });
});
