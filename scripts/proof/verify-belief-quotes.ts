import fs from 'node:fs';
import path from 'node:path';
import { parseCliArgs } from '../../src/lib/cli-args';
import { getAllMyths } from '../../src/lib/content-loader';
import { readBeliefCheckFile } from '../../src/lib/myths/beliefs-loader';
import { BeliefCheckFileSchema } from '../../src/lib/myths/beliefs-schema';
import { verifyBeliefQuotes } from '../../src/lib/proof/beliefs/verify';

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2), {
    'extra-dir': 'string',
    previous: 'string',
    next: 'string',
    now: 'string',
  });

  if (!args['extra-dir']) {
    console.error('verify-belief-quotes.ts requires --extra-dir <dir>');
    process.exit(2);
  }

  const now = args.now ? new Date(args.now) : new Date();
  if (Number.isNaN(now.getTime())) {
    console.error(`Invalid --now timestamp: ${args.now}`);
    process.exit(2);
  }

  const previous = readBeliefCheckFile();
  const myths = getAllMyths();
  const result = BeliefCheckFileSchema.parse(
    await verifyBeliefQuotes(myths, previous, { now })
  );

  const outDir = path.resolve(args['extra-dir']);
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'beliefs.json');
  fs.writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n', 'utf-8');

  const count = Object.keys(result.sources).length;
  console.log(`✅ Verified ${count} belief source(s) -> ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
