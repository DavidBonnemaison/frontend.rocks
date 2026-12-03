import fs from 'node:fs';
import path from 'node:path';
import { CONTENT_DIR } from '../paths';
import { CrowdAggregateSchema, type CrowdAggregate } from './aggregate-schema';

export function crowdResultsFile(): string {
  return process.env.FR_CROWD_RESULTS_FILE ?? path.join(CONTENT_DIR, '.proof-results', 'crowd.json');
}

/**
 * Reads `content/.proof-results/crowd.json` at build time.
 * Returns `null` when the file is absent (no reader reports aggregated yet).
 */
export function readCrowdAggregate(filePath: string = crowdResultsFile()): CrowdAggregate | null {
  if (!fs.existsSync(filePath)) return null;
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as unknown;
  return CrowdAggregateSchema.parse(raw);
}
