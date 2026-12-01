import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { isHtmlNoindex, selectLighthouseUrls } from '../scripts/perf/lighthouse-urls';

const tempDirs: string[] = [];

function makeTempDist(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fr-lhci-urls-'));
  tempDirs.push(dir);
  return dir;
}

function writePage(distDir: string, relPath: string, html: string): void {
  const full = path.join(distDir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, html, 'utf-8');
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('pickLighthouseUrls', () => {
  it('skips noindex pages, picks alphabetically first indexable page per type, and skips empty types', () => {
    const dist = makeTempDist();
    writePage(dist, 'index.html', '<html><head></head><body>home</body></html>');
    writePage(dist, 'concepts/index.html', '<html><head></head><body>catalog</body></html>');
    writePage(dist, 'map/index.html', '<html><head></head><body>map</body></html>');

    writePage(
      dist,
      'concepts/aaa-unverified/index.html',
      '<html><head><meta name="robots" content="noindex, follow"></head></html>'
    );
    writePage(
      dist,
      'concepts/bbb-proven/index.html',
      '<html><head><meta name="robots" content="index, follow"></head></html>'
    );
    writePage(
      dist,
      'concepts/ccc-proven/index.html',
      '<html><head><meta name="robots" content="index, follow"></head></html>'
    );

    // Autopsies: all noindex -> skipped
    writePage(
      dist,
      'autopsies/case-1/index.html',
      '<html><head><meta content="noindex" name="robots"></head></html>'
    );

    // Symptoms: directory absent -> skipped

    const res = selectLighthouseUrls(dist);
    expect(res.urls).toEqual([
      'index.html',
      'concepts/index.html',
      'map/index.html',
      'concepts/bbb-proven/index.html',
    ]);
    expect(res.skipped).toEqual([
      'lighthouse: no indexable autopsy yet',
      'lighthouse: no indexable symptom yet',
    ]);
  });

  it('detects noindex regardless of attribute order', () => {
    expect(isHtmlNoindex('<meta name="robots" content="noindex, follow">')).toBe(true);
    expect(isHtmlNoindex('<meta content="noindex" name="robots">')).toBe(true);
    expect(isHtmlNoindex('<meta name="robots" content="index, follow">')).toBe(false);
  });
});
