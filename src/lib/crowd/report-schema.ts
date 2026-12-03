import { z } from 'zod';

export const CROWD_ENGINES = ['chromium', 'gecko', 'webkit'] as const;
export type CrowdEngine = (typeof CROWD_ENGINES)[number];

export const CROWD_BRANDS = [
  'chrome',
  'edge',
  'opera',
  'samsung-internet',
  'brave',
  'firefox',
  'safari',
  'other',
] as const;
export type CrowdBrand = (typeof CROWD_BRANDS)[number];

export const CROWD_OSES = [
  'windows',
  'macos',
  'linux',
  'android',
  'ios',
  'chromeos',
  'other',
] as const;
export type CrowdOs = (typeof CROWD_OSES)[number];

export const ReportResultSchema = z
  .object({
    experimentId: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(120),
    expectKey: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(80),
    status: z.enum(['pass', 'fail', 'error']),
    observedHash: z.string().regex(/^[0-9a-f]{64}$/),
  })
  .strict();

export const ProofReportClientSchema = z
  .object({
    engine: z.enum(CROWD_ENGINES),
    brand: z.enum(CROWD_BRANDS),
    major: z.number().int().min(1).max(999),
    os: z.enum(CROWD_OSES),
    mobile: z.boolean(),
  })
  .strict();

export const ProofReportSchema = z
  .object({
    v: z.literal(1),
    reportId: z.string().uuid(),
    pageId: z.string().max(120),
    client: ProofReportClientSchema,
    results: z.array(ReportResultSchema).min(1).max(60),
  })
  .strict();

export type ProofReport = z.infer<typeof ProofReportSchema>;
export type ReportResult = z.infer<typeof ReportResultSchema>;
export type ProofReportClient = z.infer<typeof ProofReportClientSchema>;

export interface ProofReportFieldDoc {
  path: string;
  description: string;
}

const TOP_LEVEL_DESCRIPTIONS: Record<keyof ProofReport, string> = {
  v: 'Payload schema version (1).',
  reportId: 'Random UUID generated per run; not stored or linked across runs.',
  pageId: 'Identifier of the page whose experiments were run.',
  client: 'Coarse browser and OS metadata only (no screen, language, timezone, or IP).',
  results: 'Per-experiment pass/fail/error outcomes and SHA-256 hash of observed output.',
};

const CLIENT_DESCRIPTIONS: Record<keyof ProofReportClient, string> = {
  engine: 'Browser engine family (chromium, gecko, or webkit).',
  brand: 'Coarse browser brand (chrome, edge, opera, samsung-internet, brave, firefox, safari, other).',
  major: 'Major version number only (integer 1–999).',
  os: 'Operating system family (windows, macos, linux, android, ios, chromeos, other).',
  mobile: 'Whether the browser reports a mobile form factor.',
};

const RESULT_DESCRIPTIONS: Record<keyof ReportResult, string> = {
  experimentId: 'Identifier of the experiment that ran.',
  expectKey: 'Identifier of the evaluated expectation case.',
  status: 'Outcome in your browser (pass, fail, or error).',
  observedHash: 'SHA-256 hex digest of canonical JSON { treatment, control }.',
};

/**
 * Generates the exact list of fields sent in a crowd report directly from `ProofReportSchema`.
 * Used by both the opt-in disclosure ("What is sent?") and `/privacy/`.
 */
export function getProofReportFieldDocs(): ProofReportFieldDoc[] {
  const docs: ProofReportFieldDoc[] = [];
  const topKeys = Object.keys(ProofReportSchema.shape) as Array<keyof ProofReport>;
  for (const key of topKeys) {
    docs.push({ path: key, description: TOP_LEVEL_DESCRIPTIONS[key] });
    if (key === 'client') {
      const clientKeys = Object.keys(ProofReportClientSchema.shape) as Array<
        keyof ProofReportClient
      >;
      for (const ck of clientKeys) {
        docs.push({ path: `client.${ck}`, description: CLIENT_DESCRIPTIONS[ck] });
      }
    } else if (key === 'results') {
      const resultKeys = Object.keys(ReportResultSchema.shape) as Array<keyof ReportResult>;
      for (const rk of resultKeys) {
        docs.push({ path: `results[].${rk}`, description: RESULT_DESCRIPTIONS[rk] });
      }
    }
  }
  return docs;
}
