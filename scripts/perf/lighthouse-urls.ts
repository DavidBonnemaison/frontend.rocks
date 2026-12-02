import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NOINDEX_RE = /<meta\s+[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i;
const NOINDEX_RE_ALT = /<meta\s+[^>]*content=["'][^"']*noindex[^"']*["'][^>]*name=["']robots["']/i;

const CORE_URLS = ['index.html', 'concepts/index.html', 'map/index.html'] as const;
const EXTRA_INDEXABLE_URLS = ['colophon/index.html', 'proof/index.html'] as const;

const DYNAMIC_SECTIONS = [
  { dir: 'concepts', singular: 'concept' },
  { dir: 'autopsies', singular: 'autopsy' },
  { dir: 'symptoms', singular: 'symptom' },
] as const;

export function isHtmlNoindex(html: string): boolean {
  return NOINDEX_RE.test(html) || NOINDEX_RE_ALT.test(html);
}

export interface PickLighthouseResult {
  urls: string[];
  skipped: string[];
}

export function selectLighthouseUrls(distDir: string): PickLighthouseResult {
  const urls: string[] = [];
  const skipped: string[] = [];

  for (const rel of CORE_URLS) {
    const htmlPath = path.join(distDir, rel);
    if (!fs.existsSync(htmlPath)) {
      skipped.push(`lighthouse: ${rel} missing, skipping`);
      continue;
    }
    const html = fs.readFileSync(htmlPath, 'utf-8');
    if (isHtmlNoindex(html)) {
      skipped.push(`lighthouse: ${rel} is noindex, skipping`);
      continue;
    }
    urls.push(rel);
  }

  for (const rel of EXTRA_INDEXABLE_URLS) {
    const htmlPath = path.join(distDir, rel);
    if (!fs.existsSync(htmlPath)) continue;
    const html = fs.readFileSync(htmlPath, 'utf-8');
    if (!isHtmlNoindex(html)) {
      urls.push(rel);
    }
  }

  for (const section of DYNAMIC_SECTIONS) {
    const sectionDir = path.join(distDir, section.dir);
    if (!fs.existsSync(sectionDir)) {
      skipped.push(`lighthouse: no indexable ${section.singular} yet`);
      continue;
    }

    const entries = fs
      .readdirSync(sectionDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b));

    let chosen: string | null = null;
    for (const slug of entries) {
      const htmlPath = path.join(sectionDir, slug, 'index.html');
      if (!fs.existsSync(htmlPath)) continue;
      const html = fs.readFileSync(htmlPath, 'utf-8');
      if (!isHtmlNoindex(html)) {
        chosen = `${section.dir}/${slug}/index.html`;
        break;
      }
    }

    if (chosen) {
      urls.push(chosen);
    } else {
      skipped.push(`lighthouse: no indexable ${section.singular} yet`);
    }
  }

  return { urls, skipped };
}

export function pickLighthouseUrls(distDir: string): string[] {
  const { urls, skipped } = selectLighthouseUrls(distDir);
  for (const msg of skipped) {
    console.log(msg);
  }
  return urls;
}

async function main(): Promise<void> {
  const distDir = path.resolve(process.argv[2] ?? 'dist');
  const urls = pickLighthouseUrls(distDir);
  for (const url of urls) {
    console.log(url);
  }
}

const isDirectRun = (() => {
  const entry = process.argv[1];
  if (!entry) return false;
  const selfPath = typeof __filename !== 'undefined' ? __filename : fileURLToPath(import.meta.url);
  return path.resolve(entry) === path.resolve(selfPath);
})();

if (isDirectRun) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
