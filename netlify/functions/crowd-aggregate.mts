import { getStore } from '@netlify/blobs';
import {
  ageInUtcDays,
  aggregateReports,
  CELL_WINDOW_DAYS,
} from '../../src/lib/crowd/aggregate';
import { ProofReportSchema, type ProofReport } from '../../src/lib/crowd/report-schema';
import type { ProofResults } from '../../src/lib/proof/results-schema';

const COUNT_RETENTION_DAYS = 7;
const RESULTS_URL = 'https://frontend.rocks/data/results.json';

export async function runCrowdAggregation(now: Date = new Date()): Promise<void> {
  const store = getStore('crowd-reports');

  // 1. Purge old daily counters (> 7 days).
  for await (const page of store.list({ prefix: 'count/', paginate: true })) {
    for (const blob of page.blobs) {
      const day = blob.key.slice('count/'.length);
      if (ageInUtcDays(day, now) > COUNT_RETENTION_DAYS) {
        await store.delete(blob.key);
      }
    }
  }

  // 2. Load raw reports within 90 days and delete expired reports (> 90 days).
  const reports: { day: string; report: ProofReport }[] = [];
  for await (const page of store.list({ prefix: 'raw/', paginate: true })) {
    for (const blob of page.blobs) {
      const rest = blob.key.slice('raw/'.length);
      const slashIdx = rest.indexOf('/');
      if (slashIdx <= 0) continue;
      const day = rest.slice(0, slashIdx);
      if (ageInUtcDays(day, now) > CELL_WINDOW_DAYS) {
        await store.delete(blob.key);
        continue;
      }
      const raw = await store.get(blob.key, { type: 'json' });
      const parsed = ProofReportSchema.safeParse(raw);
      if (parsed.success) {
        reports.push({ day, report: parsed.data });
      }
    }
  }

  // 3. Fetch official results and compute aggregate.
  const baseUrl = process.env.URL ?? 'https://frontend.rocks';
  const resultsUrl = baseUrl.startsWith('http') ? `${baseUrl.replace(/\/$/, '')}/data/results.json` : RESULTS_URL;
  const res = await fetch(resultsUrl, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`Failed to fetch official results from ${resultsUrl} (${res.status})`);
  }
  const official = (await res.json()) as Pick<ProofResults, 'experiments'>;

  const aggregate = aggregateReports(reports, official, now);
  await store.setJSON('aggregate/latest', aggregate);
}

export default async function handler(): Promise<void> {
  await runCrowdAggregation(new Date());
}

export const config = {
  schedule: '@daily',
};
