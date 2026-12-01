import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { NAV_SECTIONS } from '@/config/navigation';
import { INTEROP_PAGE_ENABLED, PASTE_YOUR_BUG_ENABLED } from '@/config/features';
import { getVisibleNav, isNavAvailabilityVisible } from '@/lib/navigation';

const tmpDirs: string[] = [];

function makeTmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fr-nav-'));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Navigation configuration and visibility', () => {
  it('defines the 3 top-level sections Learn, Debug, Platform', () => {
    expect(NAV_SECTIONS.map((s) => s.id)).toEqual(['learn', 'debug', 'platform']);
    expect(NAV_SECTIONS.map((s) => s.label)).toEqual(['Learn', 'Debug', 'Platform']);
  });

  it('defaults feature flags to false', () => {
    expect(PASTE_YOUR_BUG_ENABLED).toBe(false);
    expect(INTEROP_PAGE_ENABLED).toBe(false);
  });

  it('hides unavailable links when content directories are absent and flags are false', () => {
    const dir = makeTmpDir();
    const visible = getVisibleNav({
      contentDir: dir,
      pasteYourBugEnabled: false,
      interopPageEnabled: false,
    });
    const hrefs = visible.flatMap((s) => s.links.map((l) => l.href));
    expect(hrefs).toContain('/concepts/');
    expect(hrefs).toContain('/paths/');
    expect(hrefs).toContain('/map/');
    expect(hrefs).toContain('/symptoms/');
    expect(hrefs).toContain('/autopsies/');
    expect(hrefs).toContain('/diagnose/');
    expect(hrefs).toContain('/vs/');
    expect(hrefs).toContain('/platform/baseline/');

    expect(hrefs).not.toContain('/deep-dives/');
    expect(hrefs).not.toContain('/debug/#paste');
    expect(hrefs).not.toContain('/changelog/');
    expect(hrefs).not.toContain('/interop-gaps/');
  });

  it('shows deep-dives only when at least one proven deep-dive exists', () => {
    const dir = makeTmpDir();
    const ddDir = path.join(dir, 'deep-dives');
    fs.mkdirSync(ddDir, { recursive: true });
    fs.writeFileSync(
      path.join(ddDir, 'draft.mdx'),
      '---\nid: draft\nproof_status: unverified\n---\nHello\n',
    );
    expect(isNavAvailabilityVisible('deep-dives', { contentDir: dir })).toBe(false);

    fs.writeFileSync(
      path.join(ddDir, 'proven.mdx'),
      '---\nid: proven\nproof_status: proven\n---\nHello\n',
    );
    expect(isNavAvailabilityVisible('deep-dives', { contentDir: dir })).toBe(true);
  });

  it('shows changelog when content/changelog/ has at least one entry', () => {
    const dir = makeTmpDir();
    expect(isNavAvailabilityVisible('changelog', { contentDir: dir })).toBe(false);

    const clDir = path.join(dir, 'changelog');
    fs.mkdirSync(clDir, { recursive: true });
    fs.writeFileSync(path.join(clDir, '2026-12.mdx'), '---\nid: cl-1\n---\n');
    expect(isNavAvailabilityVisible('changelog', { contentDir: dir })).toBe(true);
  });

  it('respects feature flags for paste-your-bug and interop', () => {
    const dir = makeTmpDir();
    expect(isNavAvailabilityVisible('paste-your-bug', { contentDir: dir, pasteYourBugEnabled: true })).toBe(true);
    expect(isNavAvailabilityVisible('interop', { contentDir: dir, interopPageEnabled: true })).toBe(true);
  });
});
