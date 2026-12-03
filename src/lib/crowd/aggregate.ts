import type { EngineId } from '../proof/claim-schema';
import type { ProofResults } from '../proof/results-schema';
import type { CrowdAggregate, CrowdCell, CrowdDisagreement } from './aggregate-schema';
import type { CrowdEngine, ProofReport } from './report-schema';

export const CELL_WINDOW_DAYS = 90;
export const DISAGREEMENT_WINDOW_DAYS = 14;
export const DISPLAYABLE_MIN_REPORTS = 3;
export const DISPLAYABLE_MIN_DAYS = 2;
export const DISAGREEMENT_MIN_REPORTS = 5;
export const DISAGREEMENT_MIN_DAYS = 2;
export const DISAGREEMENT_MIN_RATIO = 0.8;

const MS_PER_DAY = 86_400_000;

export function crowdEngineToOfficialEngine(engine: CrowdEngine): EngineId {
  return engine === 'gecko' ? 'firefox' : engine;
}

/**
 * Returns the integer number of UTC days between `day` ("YYYY-MM-DD") and `now` (UTC date).
 * Negative values mean `day` is in the future relative to `now`.
 */
export function ageInUtcDays(day: string, now: Date): number {
  const dayMs = Date.parse(`${day}T00:00:00.000Z`);
  if (Number.isNaN(dayMs)) return Number.POSITIVE_INFINITY;
  const nowDayStr = now.toISOString().slice(0, 10);
  const nowDayMs = Date.parse(`${nowDayStr}T00:00:00.000Z`);
  return Math.floor((nowDayMs - dayMs) / MS_PER_DAY);
}

interface CellAccumulator {
  reports: number;
  days: Set<string>;
  pass: number;
  fail: number;
  error: number;
  hashes: Map<string, number>;
}

interface DisagreementAccumulator {
  experimentId: string;
  expectKey: string;
  engine: CrowdEngine;
  major: number;
  reports: number;
  days: Set<string>;
  pass: number;
  fail: number;
}

function dominantHash(hashes: Map<string, number>): string | null {
  let bestHash: string | null = null;
  let bestCount = -1;
  for (const [hash, count] of hashes.entries()) {
    if (count > bestCount || (count === bestCount && (bestHash === null || hash < bestHash))) {
      bestHash = hash;
      bestCount = count;
    }
  }
  return bestHash;
}

/**
 * Pure aggregator for anonymous reader reports.
 * - Cells cover a 90-day window (`displayable` when reports >= 3 and distinctDays >= 2).
 * - Disagreements cover a 14-day window per (experimentId, expectKey, engine, major):
 *   listed when >= 5 reports across >= 2 distinct days with >= 80% contradicting the official status.
 */
export function aggregateReports(
  reports: readonly { day: string; report: ProofReport }[],
  official: Pick<ProofResults, 'experiments'>,
  now: Date
): CrowdAggregate {
  const cellBuckets = new Map<string, Map<string, CellAccumulator>>();
  const disagreementBuckets = new Map<string, DisagreementAccumulator>();

  for (const entry of reports) {
    const age = ageInUtcDays(entry.day, now);
    if (age < 0 || age > CELL_WINDOW_DAYS) continue;

    const { client, results } = entry.report;
    const browserKey = `${client.brand}-${client.major}-${client.os}`;

    for (const r of results) {
      const caseKey = `${r.experimentId}#${r.expectKey}`;
      let byBrowser = cellBuckets.get(caseKey);
      if (!byBrowser) {
        byBrowser = new Map<string, CellAccumulator>();
        cellBuckets.set(caseKey, byBrowser);
      }
      let acc = byBrowser.get(browserKey);
      if (!acc) {
        acc = {
          reports: 0,
          days: new Set<string>(),
          pass: 0,
          fail: 0,
          error: 0,
          hashes: new Map<string, number>(),
        };
        byBrowser.set(browserKey, acc);
      }
      acc.reports += 1;
      acc.days.add(entry.day);
      acc[r.status] += 1;
      acc.hashes.set(r.observedHash, (acc.hashes.get(r.observedHash) ?? 0) + 1);

      if (age <= DISAGREEMENT_WINDOW_DAYS) {
        const dKey = `${caseKey}|${client.engine}|${client.major}`;
        let dAcc = disagreementBuckets.get(dKey);
        if (!dAcc) {
          dAcc = {
            experimentId: r.experimentId,
            expectKey: r.expectKey,
            engine: client.engine,
            major: client.major,
            reports: 0,
            days: new Set<string>(),
            pass: 0,
            fail: 0,
          };
          disagreementBuckets.set(dKey, dAcc);
        }
        dAcc.reports += 1;
        dAcc.days.add(entry.day);
        if (r.status === 'pass') dAcc.pass += 1;
        else if (r.status === 'fail') dAcc.fail += 1;
      }
    }
  }

  const cells: Record<string, Record<string, CrowdCell>> = {};
  for (const caseKey of [...cellBuckets.keys()].sort()) {
    const byBrowser = cellBuckets.get(caseKey)!;
    const outBrowsers: Record<string, CrowdCell> = {};
    for (const browserKey of [...byBrowser.keys()].sort()) {
      const acc = byBrowser.get(browserKey)!;
      const distinctDays = acc.days.size;
      const majorityCount = Math.max(acc.pass, acc.fail, acc.error);
      const agreement = acc.reports > 0 ? majorityCount / acc.reports : 0;
      outBrowsers[browserKey] = {
        reports: acc.reports,
        distinctDays,
        pass: acc.pass,
        fail: acc.fail,
        error: acc.error,
        dominantObservedHash: dominantHash(acc.hashes),
        agreement,
        displayable: acc.reports >= DISPLAYABLE_MIN_REPORTS && distinctDays >= DISPLAYABLE_MIN_DAYS,
      };
    }
    cells[caseKey] = outBrowsers;
  }

  const disagreements: CrowdDisagreement[] = [];
  for (const dKey of [...disagreementBuckets.keys()].sort()) {
    const dAcc = disagreementBuckets.get(dKey)!;
    if (dAcc.reports < DISAGREEMENT_MIN_REPORTS || dAcc.days.size < DISAGREEMENT_MIN_DAYS) {
      continue;
    }

    const officialEngine = crowdEngineToOfficialEngine(dAcc.engine);
    const officialCase = official.experiments[dAcc.experimentId]?.[dAcc.expectKey]?.[officialEngine];
    if (!officialCase || (officialCase.status !== 'pass' && officialCase.status !== 'fail')) {
      continue;
    }

    const officialStatus = officialCase.status;
    const readerMajority: 'pass' | 'fail' = officialStatus === 'pass' ? 'fail' : 'pass';
    const opposingCount = readerMajority === 'fail' ? dAcc.fail : dAcc.pass;

    if (opposingCount / dAcc.reports >= DISAGREEMENT_MIN_RATIO) {
      disagreements.push({
        experimentId: dAcc.experimentId,
        expectKey: dAcc.expectKey,
        engine: dAcc.engine,
        major: dAcc.major,
        officialStatus,
        readerMajority,
        reports: dAcc.reports,
      });
    }
  }

  return {
    schemaVersion: 1,
    generatedAt: now.toISOString(),
    windowDays: 90,
    cells,
    disagreements,
  };
}
