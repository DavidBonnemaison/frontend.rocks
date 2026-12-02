import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { z } from 'zod';
import { parseCliArgs } from '@/lib/cli-args';
import { SITE_ROOT } from '@/lib/paths';

export const PageBudgetSchema = z.object({
  initialJsGzipKB: z.number().positive(),
  cssGzipKB: z.number().positive(),
  htmlGzipKB: z.number().positive(),
  preloadedFonts: z.number().int().nonnegative(),
});

export type PageBudget = z.infer<typeof PageBudgetSchema>;

export const PerfBudgetsSchema = z.object({
  schemaVersion: z.literal(1),
  pages: z
    .object({
      default: PageBudgetSchema,
    })
    .catchall(PageBudgetSchema.partial()),
  lab: z.object({
    maxEventDurationMs: z.number().positive(),
    cpuThrottling: z.number().positive(),
  }),
});

export type PerfBudgetsConfig = z.infer<typeof PerfBudgetsSchema>;

export interface PageMeasurement {
  route: string;
  htmlFile: string;
  initialJsGzipKB: number;
  cssGzipKB: number;
  htmlGzipKB: number;
  preloadedFonts: number;
  jsFiles: string[];
  cssFiles: string[];
  budget: PageBudget;
  violations: string[];
}

export interface BudgetCheckSummary {
  ok: boolean;
  pages: PageMeasurement[];
  violations: Array<{ route: string; message: string }>;
}

function listHtmlFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      listHtmlFiles(full, out);
    } else if (entry.name === 'index.html') {
      out.push(full);
    }
  }
  return out;
}

function isSameOriginAsset(ref: string): boolean {
  return ref.startsWith('/') && !ref.startsWith('//');
}

function stripQueryAndHash(ref: string): string {
  return ref.split('#')[0].split('?')[0];
}

function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(tag)) !== null) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

export function extractHtmlResources(html: string): {
  jsUrls: string[];
  cssUrls: string[];
  preloadedFonts: number;
} {
  const jsSet = new Set<string>();
  const cssSet = new Set<string>();
  let preloadedFonts = 0;

  const scriptRe = /<script\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = scriptRe.exec(html)) !== null) {
    const tag = m[0];
    if (/\bnomodule\b/i.test(tag)) continue;
    const attrs = parseAttributes(tag);
    if (attrs.src && isSameOriginAsset(attrs.src)) {
      jsSet.add(stripQueryAndHash(attrs.src));
    }
  }

  const linkRe = /<link\b[^>]*>/gi;
  while ((m = linkRe.exec(html)) !== null) {
    const attrs = parseAttributes(m[0]);
    const relTokens = (attrs.rel ?? '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (relTokens.includes('stylesheet') && attrs.href && isSameOriginAsset(attrs.href)) {
      cssSet.add(stripQueryAndHash(attrs.href));
    }
    if (relTokens.includes('preload') && (attrs.as ?? '').toLowerCase() === 'font') {
      preloadedFonts += 1;
    }
  }

  return {
    jsUrls: [...jsSet].sort(),
    cssUrls: [...cssSet].sort(),
    preloadedFonts,
  };
}

function toRoute(distDir: string, htmlFile: string): string {
  const rel = path.relative(distDir, htmlFile).replace(/\\/g, '/');
  if (rel === 'index.html') return '/';
  const dir = rel.replace(/\/index\.html$/, '');
  return `/${dir}/`;
}

function roundKB(bytes: number): number {
  return Math.round((bytes / 1024) * 100) / 100;
}

function gzipSizeBytes(buf: Buffer, cache?: Map<string, number>, cacheKey?: string): number {
  if (cache && cacheKey && cache.has(cacheKey)) {
    return cache.get(cacheKey)!;
  }
  const size = zlib.gzipSync(buf, { level: 9 }).length;
  if (cache && cacheKey) {
    cache.set(cacheKey, size);
  }
  return size;
}

export function resolvePageBudget(route: string, config: PerfBudgetsConfig): PageBudget {
  const exact = config.pages[route];
  if (exact) {
    return { ...config.pages.default, ...exact };
  }
  for (const [pattern, override] of Object.entries(config.pages)) {
    if (pattern === 'default' || !pattern.endsWith('/*')) continue;
    const prefix = pattern.slice(0, -1); // keep trailing '/'
    if (route.startsWith(prefix)) {
      return { ...config.pages.default, ...override };
    }
  }
  return config.pages.default;
}

export function checkPerfBudgets(distDir: string, config: PerfBudgetsConfig): BudgetCheckSummary {
  const htmlFiles = listHtmlFiles(distDir).sort();
  const assetGzipCache = new Map<string, number>();
  const pages: PageMeasurement[] = [];
  const allViolations: Array<{ route: string; message: string }> = [];

  for (const htmlFile of htmlFiles) {
    const route = toRoute(distDir, htmlFile);
    const htmlBuf = fs.readFileSync(htmlFile);
    const html = htmlBuf.toString('utf-8');
    const { jsUrls, cssUrls, preloadedFonts } = extractHtmlResources(html);

    let jsBytes = 0;
    for (const ref of jsUrls) {
      const assetPath = path.join(distDir, ref.replace(/^\/+/, ''));
      if (fs.existsSync(assetPath)) {
        jsBytes += gzipSizeBytes(fs.readFileSync(assetPath), assetGzipCache, assetPath);
      }
    }

    let cssBytes = 0;
    for (const ref of cssUrls) {
      const assetPath = path.join(distDir, ref.replace(/^\/+/, ''));
      if (fs.existsSync(assetPath)) {
        cssBytes += gzipSizeBytes(fs.readFileSync(assetPath), assetGzipCache, assetPath);
      }
    }

    const htmlBytes = gzipSizeBytes(htmlBuf);
    const initialJsGzipKB = roundKB(jsBytes);
    const cssGzipKB = roundKB(cssBytes);
    const htmlGzipKB = roundKB(htmlBytes);
    const budget = resolvePageBudget(route, config);

    const violations: string[] = [];
    if (jsBytes / 1024 > budget.initialJsGzipKB) {
      violations.push(`JS ${initialJsGzipKB.toFixed(2)} KB > ${budget.initialJsGzipKB} KB`);
    }
    if (cssBytes / 1024 > budget.cssGzipKB) {
      violations.push(`CSS ${cssGzipKB.toFixed(2)} KB > ${budget.cssGzipKB} KB`);
    }
    if (htmlBytes / 1024 > budget.htmlGzipKB) {
      violations.push(`HTML ${htmlGzipKB.toFixed(2)} KB > ${budget.htmlGzipKB} KB`);
    }
    if (preloadedFonts > budget.preloadedFonts) {
      violations.push(`preloaded fonts ${preloadedFonts} > ${budget.preloadedFonts}`);
    }

    for (const msg of violations) {
      allViolations.push({ route, message: msg });
    }

    pages.push({
      route,
      htmlFile,
      initialJsGzipKB,
      cssGzipKB,
      htmlGzipKB,
      preloadedFonts,
      jsFiles: jsUrls,
      cssFiles: cssUrls,
      budget,
      violations,
    });
  }

  pages.sort((a, b) => b.initialJsGzipKB - a.initialJsGzipKB || a.route.localeCompare(b.route));

  return {
    ok: allViolations.length === 0,
    pages,
    violations: allViolations,
  };
}

export function formatBudgetReport(summary: BudgetCheckSummary): string {
  const lines: string[] = [
    '# Performance Budgets Report',
    '',
    `Checked ${summary.pages.length} pages. Status: ${summary.ok ? 'PASS' : 'FAIL'}.`,
    '',
    '| Route | JS gzip (KB) | Limit | CSS gzip (KB) | HTML gzip (KB) | Preloaded fonts | Status |',
    '| :--- | ---: | ---: | ---: | ---: | ---: | :--- |',
  ];

  for (const p of summary.pages) {
    const status = p.violations.length === 0 ? 'OK' : `FAIL (${p.violations.join('; ')})`;
    lines.push(
      `| \`${p.route}\` | ${p.initialJsGzipKB.toFixed(2)} | ${p.budget.initialJsGzipKB} | ${p.cssGzipKB.toFixed(2)} | ${p.htmlGzipKB.toFixed(2)} | ${p.preloadedFonts} | ${status} |`
    );
  }

  if (summary.violations.length > 0) {
    lines.push('', '## Violations', '');
    for (const v of summary.violations) {
      lines.push(`- \`${v.route}\`: ${v.message}`);
    }
  }

  return `${lines.join('\n')}\n`;
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2), {
    report: 'boolean',
    dist: 'string',
    budgets: 'string',
  });

  const distDir = path.resolve(args.dist ?? path.join(SITE_ROOT, 'dist'));
  const budgetsPath = path.resolve(args.budgets ?? path.join(SITE_ROOT, 'perf-budgets.json'));

  if (!fs.existsSync(distDir)) {
    throw new Error(`dist directory not found: ${distDir}. Run "npm run build-prod" first.`);
  }

  const rawConfig = JSON.parse(fs.readFileSync(budgetsPath, 'utf-8')) as unknown;
  const config = PerfBudgetsSchema.parse(rawConfig);
  const summary = checkPerfBudgets(distDir, config);

  if (summary.pages.length === 0) {
    throw new Error(`No index.html files found under ${distDir}`);
  }

  const top = summary.pages.slice(0, 25);
  console.log(
    `Performance budgets (${summary.pages.length} pages checked, showing top ${top.length} by JS gzip KB):`
  );
  console.log(
    `${'Route'.padEnd(52)} ${'JS KB'.padStart(8)} ${'Limit'.padStart(6)} ${'CSS KB'.padStart(8)} ${'HTML KB'.padStart(8)} ${'Fonts'.padStart(6)}  Status`
  );
  for (const p of top) {
    const status = p.violations.length === 0 ? 'OK' : `FAIL: ${p.violations.join('; ')}`;
    console.log(
      `${p.route.padEnd(52)} ${p.initialJsGzipKB.toFixed(2).padStart(8)} ${String(p.budget.initialJsGzipKB).padStart(6)} ${p.cssGzipKB.toFixed(2).padStart(8)} ${p.htmlGzipKB.toFixed(2).padStart(8)} ${String(p.preloadedFonts).padStart(6)}  ${status}`
    );
  }

  if (args.report) {
    const reportPath = path.join(SITE_ROOT, 'artifacts', 'perf-budgets.md');
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(reportPath, formatBudgetReport(summary), 'utf-8');
    console.log(`Wrote report to ${reportPath}`);
  }

  if (!summary.ok) {
    console.error(`\nBudget check failed with ${summary.violations.length} violation(s):`);
    for (const v of summary.violations) {
      console.error(`  - ${v.route}: ${v.message}`);
    }
    process.exit(1);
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
