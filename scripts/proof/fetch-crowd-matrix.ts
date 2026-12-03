import fs from 'node:fs';
import path from 'node:path';
import { parseCliArgs } from '../../src/lib/cli-args';
import { CrowdAggregateSchema } from '../../src/lib/crowd/aggregate-schema';

const DEFAULT_MATRIX_URL = 'https://frontend.rocks/api/crowd-matrix';

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2), {
    'extra-dir': 'string',
    previous: 'string',
    next: 'string',
    now: 'string',
    url: 'string',
  });

  if (!args['extra-dir']) {
    console.error('fetch-crowd-matrix.ts requires --extra-dir <dir>');
    process.exit(2);
  }

  const url = args.url ?? DEFAULT_MATRIX_URL;
  let raw: unknown;
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      console.warn(`⚠️  crowd-matrix fetch returned HTTP ${res.status}; keeping previous file.`);
      return;
    }
    raw = await res.json();
  } catch (err) {
    console.warn(
      `⚠️  crowd-matrix fetch failed (${err instanceof Error ? err.message : String(err)}); keeping previous file.`
    );
    return;
  }

  const parsed = CrowdAggregateSchema.safeParse(raw);
  if (!parsed.success) {
    console.warn(
      `⚠️  crowd-matrix payload failed schema validation (${parsed.error.issues[0]?.message ?? 'invalid'}); keeping previous file.`
    );
    return;
  }

  const outDir = path.resolve(args['extra-dir']);
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'crowd.json');
  fs.writeFileSync(outPath, JSON.stringify(parsed.data, null, 2) + '\n', 'utf-8');
  console.log(`✅ Saved crowd matrix -> ${outPath}`);
}

main().catch((err) => {
  console.warn(`⚠️  crowd-matrix unexpected error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(0);
});
