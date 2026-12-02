import fs from 'node:fs';
import path from 'node:path';
import { parseCliArgs } from '../../src/lib/cli-args';
import { SITE_ROOT } from '../../src/lib/paths';
import { PLACEHOLDER_PARAM } from '../../src/lib/static-params';

/** Recursively removes any directory or file named `__none__` (or `__none__.*`) inside `rootDir`. */
export function removePlaceholders(rootDir: string): string[] {
  const removed: string[] = [];
  if (!fs.existsSync(rootDir)) return removed;

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (
        entry.name === PLACEHOLDER_PARAM ||
        entry.name.startsWith(`${PLACEHOLDER_PARAM}.`)
      ) {
        fs.rmSync(fullPath, { recursive: true, force: true });
        removed.push(path.relative(rootDir, fullPath));
        continue;
      }
      if (entry.isDirectory()) {
        walk(fullPath);
      }
    }
  }

  walk(rootDir);
  return removed.sort();
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2), { dir: 'string' });
  const targetDir = path.resolve(SITE_ROOT, args.dir ?? 'dist');
  const removed = removePlaceholders(targetDir);
  if (removed.length > 0) {
    console.log(`Removed ${removed.length} placeholder artifact(s) from ${path.relative(SITE_ROOT, targetDir)}: ${removed.join(', ')}`);
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
