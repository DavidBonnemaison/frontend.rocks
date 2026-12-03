import fs from 'node:fs';
import path from 'node:path';
import { chromium, firefox, webkit, type Browser, type BrowserType } from '@playwright/test';
import { parseCliArgs } from '../../src/lib/cli-args';
import { CONTENT_DIR, SITE_ROOT } from '../../src/lib/paths';
import { readCrowdAggregate } from '../../src/lib/crowd/crowd-loader';
import {
  readRecheckHistory,
  recheckDisagreements,
  selectDueDisagreements,
  type RecheckRunStatus,
} from '../../src/lib/crowd/disagreement-recheck';
import type { EngineId } from '../../src/lib/proof/claim-schema';
import { loadExperimentBundle } from '../../src/lib/proof/experiment-bundles';
import { historyDir } from '../../src/lib/proof/history-loader';
import { runExperimentInEngine } from './runner-core';
import { startStaticServer, type StaticServer } from './static-server';
import { startTestServer, type TestServer } from './test-server';

const ENGINES: Record<EngineId, BrowserType> = { chromium, firefox, webkit };

function listPriorHistoryFiles(): string[] {
  const files: string[] = [];
  const recheckFile = path.join(CONTENT_DIR, '.proof-results', 'crowd-rechecks.jsonl');
  if (fs.existsSync(recheckFile)) files.push(recheckFile);
  const hDir = historyDir();
  if (fs.existsSync(hDir)) {
    for (const name of fs.readdirSync(hDir).filter((f) => f.endsWith('.jsonl')).sort()) {
      files.push(path.join(hDir, name));
    }
  }
  return files;
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2), {
    'extra-dir': 'string',
    previous: 'string',
    next: 'string',
    now: 'string',
  });

  if (!args['extra-dir']) {
    console.error('recheck-crowd-disagreements.ts requires --extra-dir <dir>');
    process.exit(2);
  }

  const now = args.now ? new Date(args.now) : new Date();
  if (Number.isNaN(now.getTime())) {
    console.error(`Invalid --now timestamp: ${args.now}`);
    process.exit(2);
  }

  const extraDir = path.resolve(args['extra-dir']);
  const extraCrowdPath = path.join(extraDir, 'crowd.json');
  const crowd = fs.existsSync(extraCrowdPath)
    ? readCrowdAggregate(extraCrowdPath)
    : readCrowdAggregate();

  if (!crowd || crowd.disagreements.length === 0) {
    console.log('No reader disagreements to re-verify.');
    return;
  }

  const priorRecords = readRecheckHistory(listPriorHistoryFiles());
  const due = selectDueDisagreements(crowd.disagreements, priorRecords, now);
  if (due.length === 0) {
    console.log('All reader disagreements were re-verified within the last 7 days.');
    return;
  }

  const browsers = new Map<EngineId, Browser>();
  let harnessServer: StaticServer | null = null;
  let testServer: TestServer | null = null;
  let labServer: StaticServer | null = null;

  try {
    const harnessDir = path.join(SITE_ROOT, '.proof-build', 'harness');
    if (!fs.existsSync(harnessDir)) {
      throw new Error('Missing .proof-build/harness/. Run "npm run proof:build" first.');
    }
    harnessServer = await startStaticServer(harnessDir, { host: '127.0.0.1' });

    const newRecords = await recheckDisagreements(
      crowd.disagreements,
      priorRecords,
      async (experimentId, expectKey, engine): Promise<RecheckRunStatus> => {
        const bundle = loadExperimentBundle(experimentId);
        let browser = browsers.get(engine);
        if (!browser) {
          browser = await ENGINES[engine].launch({ headless: true });
          browsers.set(engine, browser);
        }
        if (bundle.network?.mode === 'server' && !testServer) {
          testServer = await startTestServer();
        }
        if (bundle.host === 'origin' && !labServer) {
          const dir = path.join(SITE_ROOT, 'dist-lab-dev');
          if (!fs.existsSync(dir)) {
            throw new Error('Missing dist-lab-dev/ for host "origin" experiment');
          }
          labServer = await startStaticServer(dir, { host: '127.0.0.1' });
        }

        const outcome = await runExperimentInEngine({
          browser,
          engine,
          bundle,
          harnessOrigin: harnessServer!.origin,
          labOrigin: labServer?.origin ?? null,
          testServer,
          timeoutMs: 15_000,
        });
        return outcome.cases[expectKey]?.status ?? 'error';
      },
      now
    );

    if (newRecords.length === 0) return;

    const existingPath = path.join(CONTENT_DIR, '.proof-results', 'crowd-rechecks.jsonl');
    const existingText = fs.existsSync(existingPath)
      ? fs.readFileSync(existingPath, 'utf-8').trimEnd()
      : '';
    const appendedLines = newRecords.map((r) => JSON.stringify(r)).join('\n');
    const combined = existingText ? `${existingText}\n${appendedLines}\n` : `${appendedLines}\n`;

    fs.mkdirSync(extraDir, { recursive: true });
    const outPath = path.join(extraDir, 'crowd-rechecks.jsonl');
    fs.writeFileSync(outPath, combined, 'utf-8');
    console.log(`✅ Re-verified ${newRecords.length} reader disagreement(s) -> ${outPath}`);
  } finally {
    for (const browser of browsers.values()) {
      await browser.close().catch(() => {});
    }
    if (harnessServer) await (harnessServer as StaticServer).close().catch(() => {});
    if (testServer) await (testServer as TestServer).close().catch(() => {});
    if (labServer) await (labServer as StaticServer).close().catch(() => {});
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
