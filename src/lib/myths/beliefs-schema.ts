import { z } from 'zod';

export const BeliefSourceStatusSchema = z.enum(['present', 'missing', 'unreachable']);
export type BeliefSourceStatus = z.infer<typeof BeliefSourceStatusSchema>;

export const BeliefCheckEntrySchema = z.object({
  status: BeliefSourceStatusSchema,
  checkedAt: z.string(),
});
export type BeliefCheckEntry = z.infer<typeof BeliefCheckEntrySchema>;

export const BeliefCheckFileSchema = z.object({
  schemaVersion: z.literal(1),
  checkedAt: z.string(),
  sources: z.record(z.string(), BeliefCheckEntrySchema),
});
export type BeliefCheckFile = z.infer<typeof BeliefCheckFileSchema>;

export function beliefSourceKey(mythId: string, apiRef: string): string {
  return `${mythId}#${apiRef}`;
}

export function emptyBeliefCheckFile(checkedAt = ''): BeliefCheckFile {
  return {
    schemaVersion: 1,
    checkedAt,
    sources: {},
  };
}
