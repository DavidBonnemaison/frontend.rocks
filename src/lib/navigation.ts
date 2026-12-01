import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { INTEROP_PAGE_ENABLED, PASTE_YOUR_BUG_ENABLED } from '@/config/features';
import {
  NAV_SECTIONS,
  type NavAvailability,
  type NavSection,
} from '@/config/navigation';
import { CONTENT_DIR } from './paths';

export interface NavVisibilityOptions {
  contentDir?: string;
  pasteYourBugEnabled?: boolean;
  interopPageEnabled?: boolean;
}

function hasProvenDeepDive(contentDir: string): boolean {
  const dir = path.join(contentDir, 'deep-dives');
  if (!fs.existsSync(dir)) return false;
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.mdx') || f.endsWith('.md'));
  for (const file of files) {
    try {
      const parsed = matter(fs.readFileSync(path.join(dir, file), 'utf-8'));
      if (parsed.data?.proof_status === 'proven') {
        return true;
      }
    } catch {
      // Ignore malformed files here; content validation reports them separately.
    }
  }
  return false;
}

function hasChangelogEntries(contentDir: string): boolean {
  const dir = path.join(contentDir, 'changelog');
  if (!fs.existsSync(dir)) return false;
  return fs
    .readdirSync(dir)
    .some((f) => f.endsWith('.mdx') || f.endsWith('.md'));
}

export function isNavAvailabilityVisible(
  availability: NavAvailability,
  options: NavVisibilityOptions = {},
): boolean {
  const contentDir = options.contentDir ?? CONTENT_DIR;
  const pasteEnabled = options.pasteYourBugEnabled ?? PASTE_YOUR_BUG_ENABLED;
  const interopEnabled = options.interopPageEnabled ?? INTEROP_PAGE_ENABLED;

  switch (availability) {
    case 'always':
      return true;
    case 'deep-dives':
      return hasProvenDeepDive(contentDir);
    case 'paste-your-bug':
      return pasteEnabled === true;
    case 'changelog':
      return hasChangelogEntries(contentDir);
    case 'interop':
      return interopEnabled === true;
  }
}

/**
 * Server-only helper that filters NAV_SECTIONS according to build-time
 * content availability and feature flags.
 */
export function getVisibleNav(options: NavVisibilityOptions = {}): NavSection[] {
  return NAV_SECTIONS.map((section) => ({
    ...section,
    links: section.links.filter((link) => isNavAvailabilityVisible(link.availability, options)),
  })).filter((section) => section.links.length > 0);
}
