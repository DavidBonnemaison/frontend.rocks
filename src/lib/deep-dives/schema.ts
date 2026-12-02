import { z } from 'zod';
import { PageIdSchema } from '@/lib/proof/claim-schema';
import { PieceColorSchema } from '@/lib/design/piece-colors';

export const DeepDiveFrontmatterSchema = z
  .object({
    id: PageIdSchema,
    title: z.string().min(10).max(90),
    subtitle: z.string().min(20).max(160),
    issue_number: z.number().int().min(1),
    piece_color: PieceColorSchema,
    concept_ids: z.array(PageIdSchema).min(3),
    proof_status: z.enum(['unverified', 'proven']),
    published_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reading_time_min: z.number().int().min(12).max(35),
    figure_count: z.number().int().min(8),
  })
  .strict();

export type DeepDiveFrontmatter = z.infer<typeof DeepDiveFrontmatterSchema>;
