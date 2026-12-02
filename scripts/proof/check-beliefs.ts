import fs from 'node:fs';
import { beliefsResultsPath } from '../../src/lib/myths/beliefs-loader';
import { BeliefCheckFileSchema } from '../../src/lib/myths/beliefs-schema';

/**
 * PR-safe offline schema check for `content/.proof-results/beliefs.json`.
 * Makes zero network calls; missing entries for newly added myths/sources are allowed.
 */
async function main(): Promise<void> {
  const filePath = beliefsResultsPath();
  if (!fs.existsSync(filePath)) {
    console.log('✅ beliefs.json not present yet (no network calls in PR CI).');
    return;
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  const parsed = BeliefCheckFileSchema.parse(raw);
  console.log(
    `✅ beliefs.json schema valid (${Object.keys(parsed.sources).length} source entry(ies)).`
  );
}

main().catch((err) => {
  console.error(`❌ beliefs.json validation failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
