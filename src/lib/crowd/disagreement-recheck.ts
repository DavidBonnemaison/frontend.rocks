import fs from 'node:fs';
import { z } from 'zod';
import { ENGINE_IDS, type EngineId } from '../proof/claim-schema';
import { crowdEngineToOfficialEngine } from './aggregate';
import type { CrowdDisagreement } from './aggregate-schema';

export const RECHECK_RUNS = 3;
export const RECHECK_COOLDOWN_DAYS = 7;

const MS_PER_DAY = 86_400_000;

export const RecheckRunStatusSchema = z.enum(['pass', 'fail', 'error', 'vacuous']);
export type RecheckRunStatus = z.infer<typeof RecheckRunStatusSchema>;

export const RecheckHistoryRecordSchema = z
  .object({
    kind: z.literal('recheck'),
    trigger: z.literal('reader-disagreement'),
    at: z.string().datetime(),
    experimentId: z.string().min(1),
    expectKey: z.string().min(1),
    engine: z.enum(ENGINE_IDS),
    major: z.number().int().min(1).max(999),
    officialStatus: z.enum(['pass', 'fail']),
    readerMajority: z.enum(['pass', 'fail']),
    runs: z.array(RecheckRunStatusSchema).length(RECHECK_RUNS),
    confirmedOfficial: z.boolean(),
    contradictedOfficial: z.boolean(),
  })
  .strict();

export type RecheckHistoryRecord = z.infer<typeof RecheckHistoryRecordSchema>;

export type DisagreementRunner = (
  experimentId: string,
  expectKey: string,
  engine: EngineId
) => Promise<RecheckRunStatus>;

function tupleKey(experimentId: string, expectKey: string, engine: EngineId): string {
  return `${experimentId}#${expectKey}|${engine}`;
}

/**
 * Selects disagreements eligible for re-verification:
 * at most one re-run per (experimentId, expectKey, engine) every 7 days.
 */
export function selectDueDisagreements(
  disagreements: readonly CrowdDisagreement[],
  priorRecords: readonly RecheckHistoryRecord[],
  now: Date
): Array<CrowdDisagreement & { officialEngine: EngineId }> {
  const lastRunByKey = new Map<string, number>();
  for (const rec of priorRecords) {
    if (rec.trigger !== 'reader-disagreement') continue;
    const ts = Date.parse(rec.at);
    if (Number.isNaN(ts)) continue;
    const key = tupleKey(rec.experimentId, rec.expectKey, rec.engine);
    const prev = lastRunByKey.get(key);
    if (prev === undefined || ts > prev) {
      lastRunByKey.set(key, ts);
    }
  }

  const nowMs = now.getTime();
  const cooldownMs = RECHECK_COOLDOWN_DAYS * MS_PER_DAY;
  const seen = new Set<string>();
  const due: Array<CrowdDisagreement & { officialEngine: EngineId }> = [];

  for (const d of disagreements) {
    const officialEngine = crowdEngineToOfficialEngine(d.engine);
    const key = tupleKey(d.experimentId, d.expectKey, officialEngine);
    if (seen.has(key)) continue;
    seen.add(key);

    const lastTs = lastRunByKey.get(key);
    if (lastTs !== undefined && nowMs - lastTs < cooldownMs) {
      continue;
    }
    due.push({ ...d, officialEngine });
  }

  return due;
}

/**
 * Re-runs each due disagreement 3 times in its corresponding engine and returns
 * history records tagged with `trigger: 'reader-disagreement'`.
 * Never mutates official claim status directly.
 */
export async function recheckDisagreements(
  disagreements: readonly CrowdDisagreement[],
  priorRecords: readonly RecheckHistoryRecord[],
  runner: DisagreementRunner,
  now: Date = new Date()
): Promise<RecheckHistoryRecord[]> {
  const due = selectDueDisagreements(disagreements, priorRecords, now);
  const records: RecheckHistoryRecord[] = [];
  const at = now.toISOString();

  for (const item of due) {
    const runs: RecheckRunStatus[] = [];
    for (let i = 0; i < RECHECK_RUNS; i += 1) {
      try {
        runs.push(await runner(item.experimentId, item.expectKey, item.officialEngine));
      } catch {
        runs.push('error');
      }
    }

    const opposite: 'pass' | 'fail' = item.officialStatus === 'pass' ? 'fail' : 'pass';
    const confirmedOfficial = runs.every((status) => status === item.officialStatus);
    const contradictedOfficial = runs.every((status) => status === opposite);

    records.push({
      kind: 'recheck',
      trigger: 'reader-disagreement',
      at,
      experimentId: item.experimentId,
      expectKey: item.expectKey,
      engine: item.officialEngine,
      major: item.major,
      officialStatus: item.officialStatus,
      readerMajority: item.readerMajority,
      runs,
      confirmedOfficial,
      contradictedOfficial,
    });
  }

  return records;
}

/**
 * Reads prior `reader-disagreement` recheck records from one or more JSONL files.
 */
export function readRecheckHistory(filePaths: readonly string[]): RecheckHistoryRecord[] {
  const records: RecheckHistoryRecord[] = [];
  for (const filePath of filePaths) {
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, 'utf-8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = RecheckHistoryRecordSchema.safeParse(JSON.parse(trimmed));
        if (parsed.success) records.push(parsed.data);
      } catch {
        // Ignore malformed or unrelated history lines.
      }
    }
  }
  return records;
}
