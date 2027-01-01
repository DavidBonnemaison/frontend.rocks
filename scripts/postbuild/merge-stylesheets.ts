import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseCliArgs } from '../../src/lib/cli-args';
import { SITE_ROOT } from '../../src/lib/paths';

const LINK_TAG_RE = /<link\b[^>]*>/gi;
const ATTR_RE = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
const CHARSET_PREFIX_RE = /^(?:\uFEFF)?\s*@charset\s+["'][^"']*["']\s*;\s*/i;

function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  ATTR_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ATTR_RE.exec(tag)) !== null) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

function isMergeableChunkCss(href: string | undefined): href is string {
  if (!href) return false;
  if (!href.startsWith('/_next/static/chunks/')) return false;
  const clean = href.split('#')[0].split('?')[0];
  if (!clean.endsWith('.css')) return false;
  return !path.posix.basename(clean).startsWith('bundle-');
}

function listHtmlFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      listHtmlFiles(full, out);
    } else if (entry.name.endsWith('.html')) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Concatenates multiple `/_next/static/chunks/*.css` stylesheets per HTML page
 * into one deterministic `bundle-<sha1-12>.css` file while keeping the original
 * chunk files on disk for client-side navigation.
 */
export function mergeStylesheets(rootDir: string): {
  pagesMerged: number;
  bundlesWritten: number;
} {
  if (!fs.existsSync(rootDir)) {
    return { pagesMerged: 0, bundlesWritten: 0 };
  }

  const htmlFiles = listHtmlFiles(rootDir).sort();
  const writtenBundles = new Set<string>();
  let pagesMerged = 0;

  for (const htmlFile of htmlFiles) {
    const html = fs.readFileSync(htmlFile, 'utf-8');
    const stylesheetMatches: Array<{ start: number; end: number; href: string }> = [];
    const preloadMatches: Array<{ start: number; end: number; href: string }> = [];

    LINK_TAG_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = LINK_TAG_RE.exec(html)) !== null) {
      const attrs = parseAttributes(m[0]);
      const relTokens = (attrs.rel ?? '')
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);
      const href = attrs.href;
      if (!isMergeableChunkCss(href)) continue;

      if (relTokens.includes('stylesheet')) {
        stylesheetMatches.push({
          start: m.index,
          end: m.index + m[0].length,
          href,
        });
      } else if (
        relTokens.includes('preload') &&
        (attrs.as ?? '').toLowerCase() === 'style'
      ) {
        preloadMatches.push({
          start: m.index,
          end: m.index + m[0].length,
          href,
        });
      }
    }

    if (stylesheetMatches.length <= 1) continue;

    const hrefs = stylesheetMatches.map((s) => s.href);
    const mergedSet = new Set(hrefs);
    const cleanPaths = hrefs.map((h) => h.split('#')[0].split('?')[0]);

    // Verify all referenced CSS files exist before mutating the HTML.
    const diskPaths = cleanPaths.map((p) => path.join(rootDir, p.slice(1)));
    if (diskPaths.some((dp) => !fs.existsSync(dp))) continue;

    const hash = crypto
      .createHash('sha1')
      .update(hrefs.join('\n'))
      .digest('hex')
      .slice(0, 12);
    const bundleName = `bundle-${hash}.css`;
    const bundleHref = `/_next/static/chunks/${bundleName}`;
    const bundleDiskPath = path.join(rootDir, '_next', 'static', 'chunks', bundleName);

    if (!writtenBundles.has(bundleName)) {
      if (!fs.existsSync(bundleDiskPath)) {
        const chunks = diskPaths.map((dp) =>
          fs.readFileSync(dp, 'utf-8').replace(CHARSET_PREFIX_RE, '')
        );
        fs.mkdirSync(path.dirname(bundleDiskPath), { recursive: true });
        fs.writeFileSync(bundleDiskPath, chunks.join('\n'), 'utf-8');
      }
      writtenBundles.add(bundleName);
    }

    const replacements: Array<{ start: number; end: number; text: string }> = [];
    stylesheetMatches.forEach((sm, idx) => {
      replacements.push({
        start: sm.start,
        end: sm.end,
        text:
          idx === 0
            ? `<link rel="stylesheet" href="${bundleHref}" data-precedence="next"/>`
            : '',
      });
    });
    for (const pm of preloadMatches) {
      if (mergedSet.has(pm.href)) {
        replacements.push({ start: pm.start, end: pm.end, text: '' });
      }
    }

    replacements.sort((a, b) => b.start - a.start);
    let nextHtml = html;
    for (const r of replacements) {
      nextHtml = nextHtml.slice(0, r.start) + r.text + nextHtml.slice(r.end);
    }

    // Rewrite references to merged chunk stylesheets inside the RSC flight payload
    // so React hydration adopts the single bundle without re-fetching individual chunks.
    for (const href of mergedSet) {
      nextHtml = nextHtml.replaceAll(href, bundleHref);
    }

    fs.writeFileSync(htmlFile, nextHtml, 'utf-8');
    pagesMerged += 1;
  }

  return { pagesMerged, bundlesWritten: writtenBundles.size };
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2), { dir: 'string' });
  const targetDir = path.resolve(SITE_ROOT, args.dir ?? 'dist');
  const { pagesMerged, bundlesWritten } = mergeStylesheets(targetDir);
  console.log(
    `Merged stylesheets across ${pagesMerged} page(s) into ${bundlesWritten} bundle(s) in ${path.relative(SITE_ROOT, targetDir)}.`
  );
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
