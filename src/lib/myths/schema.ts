import { createHash } from 'node:crypto';
import { z } from 'zod';
import { PieceColorSchema } from '@/lib/design/piece-colors';
import { normalizeSpecText } from '@/lib/proof/spec/normalize';

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf-8').digest('hex');
}

export const BeliefSourceViaSchema = z.enum([
  'stackexchange-api',
  'hn-algolia-api',
  'devto-api',
  'html',
]);
export type BeliefSourceVia = z.infer<typeof BeliefSourceViaSchema>;

export const BeliefSourceSchema = z
  .object({
    url: z.string().url(),
    site: z.string().min(1),
    via: BeliefSourceViaSchema,
    apiRef: z.string().min(1),
    pageTitle: z.string().min(1).max(200),
    quote: z.string().min(20).max(300).nullable(),
    quoteSha256: z.string().regex(/^[0-9a-f]{64}$/),
    quoteLength: z.number().int().min(20).max(300),
    documentSha256: z.string().regex(/^[0-9a-f]{64}$/),
    verifiedAt: z.string().min(1),
    license: z.string().nullable(),
  })
  .strict()
  .superRefine((source, ctx) => {
    if (source.via === 'stackexchange-api') {
      if (source.quote !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['quote'],
          message: 'Stack Exchange sources must have quote: null (link-only policy).',
        });
      }
      return;
    }

    if (source.quote === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['quote'],
        message: `Sources via "${source.via}" must include a non-null quote.`,
      });
      return;
    }

    const normalized = normalizeSpecText(source.quote);
    const actualSha = sha256Hex(normalized);
    if (actualSha !== source.quoteSha256) {
      ctx.addIssue({
        code: 'custom',
        path: ['quoteSha256'],
        message: 'quoteSha256 does not match sha256(normalizeSpecText(quote)).',
      });
    }
    if (normalized.length !== source.quoteLength) {
      ctx.addIssue({
        code: 'custom',
        path: ['quoteLength'],
        message: `quoteLength (${source.quoteLength}) does not match normalized quote length (${normalized.length}).`,
      });
    }
  });
export type BeliefSource = z.infer<typeof BeliefSourceSchema>;

export const MythTestStanceSchema = z.enum(['refutes', 'confirms']);
export type MythTestStance = z.infer<typeof MythTestStanceSchema>;

export const MythTestSchema = z
  .object({
    claimSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    stance: MythTestStanceSchema,
  })
  .strict();
export type MythTest = z.infer<typeof MythTestSchema>;

export const MythFrontmatterSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    myth_number: z.number().int().min(1),
    piece_color: PieceColorSchema,
    title: z.string().min(10).max(110),
    belief: z.string().min(15).max(200),
    sources: z.array(BeliefSourceSchema).min(2),
    tests: z.array(MythTestSchema).min(1),
    concept_ids: z.array(z.string().min(1)).min(1),
    proof_status: z.enum(['unverified', 'proven']),
    published_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .strict()
  .superRefine((fm, ctx) => {
    const hosts = new Set<string>();
    for (const src of fm.sources) {
      try {
        hosts.add(new URL(src.url).hostname.toLowerCase());
      } catch {
        // URL validity is already checked by BeliefSourceSchema.
      }
    }
    if (hosts.size < 2) {
      ctx.addIssue({
        code: 'custom',
        path: ['sources'],
        message: 'Myth sources must span at least 2 distinct hostnames.',
      });
    }
  });

export type MythFrontmatter = z.infer<typeof MythFrontmatterSchema>;
