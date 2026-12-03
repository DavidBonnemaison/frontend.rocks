import { z } from 'zod';
import { CROWD_ENGINES } from './report-schema';

export const CrowdCellSchema = z
  .object({
    reports: z.number().int().nonnegative(),
    distinctDays: z.number().int().nonnegative(),
    pass: z.number().int().nonnegative(),
    fail: z.number().int().nonnegative(),
    error: z.number().int().nonnegative(),
    dominantObservedHash: z.string().nullable(),
    agreement: z.number().min(0).max(1),
    displayable: z.boolean(),
  })
  .strict();

export const CrowdDisagreementSchema = z
  .object({
    experimentId: z.string().min(1),
    expectKey: z.string().min(1),
    engine: z.enum(CROWD_ENGINES),
    major: z.number().int().min(1).max(999),
    officialStatus: z.enum(['pass', 'fail']),
    readerMajority: z.enum(['pass', 'fail']),
    reports: z.number().int().positive(),
  })
  .strict();

export const CrowdAggregateSchema = z
  .object({
    schemaVersion: z.literal(1),
    generatedAt: z.string(),
    windowDays: z.literal(90),
    cells: z.record(z.string(), z.record(z.string(), CrowdCellSchema)),
    disagreements: z.array(CrowdDisagreementSchema),
  })
  .strict();

export type CrowdCell = z.infer<typeof CrowdCellSchema>;
export type CrowdDisagreement = z.infer<typeof CrowdDisagreementSchema>;
export type CrowdAggregate = z.infer<typeof CrowdAggregateSchema>;

export function emptyCrowdAggregate(now: Date = new Date()): CrowdAggregate {
  return {
    schemaVersion: 1,
    generatedAt: now.toISOString(),
    windowDays: 90,
    cells: {},
    disagreements: [],
  };
}
