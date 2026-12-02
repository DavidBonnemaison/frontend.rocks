import fs from 'node:fs';
import path from 'node:path';
import { CONTENT_DIR } from '@/lib/paths';
import {
  BeliefCheckFileSchema,
  emptyBeliefCheckFile,
  type BeliefCheckFile,
} from './beliefs-schema';

export function beliefsResultsPath(): string {
  return process.env.FR_BELIEFS_RESULTS_FILE
    ? path.resolve(process.env.FR_BELIEFS_RESULTS_FILE)
    : path.join(CONTENT_DIR, '.proof-results', 'beliefs.json');
}

export function readBeliefCheckFile(filePath = beliefsResultsPath()): BeliefCheckFile {
  if (!fs.existsSync(filePath)) {
    return emptyBeliefCheckFile();
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  return BeliefCheckFileSchema.parse(raw);
}
