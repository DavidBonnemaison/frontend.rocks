import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { getAllDeepDives } from '@/lib/content-loader';
import { SITE_ROOT } from '@/lib/paths';
import { resetClaimsCache } from '@/lib/proof/claims-loader';

describe('fixtures isolation (US-43.4)', () => {
  const prevEnv = process.env.FR_INCLUDE_FIXTURES;

  afterEach(() => {
    if (prevEnv === undefined) {
      delete process.env.FR_INCLUDE_FIXTURES;
    } else {
      process.env.FR_INCLUDE_FIXTURES = prevEnv;
    }
    resetClaimsCache();
  });

  it('does not load tests/fixtures/deep-dives when FR_INCLUDE_FIXTURES is unset', () => {
    delete process.env.FR_INCLUDE_FIXTURES;
    resetClaimsCache();
    const ids = getAllDeepDives().map((d) => d.frontmatter.id);
    expect(ids).not.toContain('fixture-deep-dive');
  });

  it('loads fixture-deep-dive when FR_INCLUDE_FIXTURES=1', () => {
    process.env.FR_INCLUDE_FIXTURES = '1';
    resetClaimsCache();
    const ids = getAllDeepDives().map((d) => d.frontmatter.id);
    expect(ids).toContain('fixture-deep-dive');
  });

  it('never emits fixture-deep-dive or __none__ into production dist/', () => {
    const distDir = path.join(SITE_ROOT, 'dist');
    if (!fs.existsSync(distDir)) return;
    expect(fs.existsSync(path.join(distDir, 'deep-dives', 'fixture-deep-dive'))).toBe(false);
    expect(fs.existsSync(path.join(distDir, 'deep-dives', '__none__'))).toBe(false);
  });
});
