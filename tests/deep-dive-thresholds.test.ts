import { describe, expect, it } from 'vitest';
import type { DeepDiveFrontmatter } from '@/lib/deep-dives/schema';
import {
  checkDeepDiveThresholds,
  computeDeepDiveReadingTimeMin,
  extractDeepDiveAstStats,
} from '@/lib/deep-dives/thresholds';

function makeFrontmatter(overrides: Partial<DeepDiveFrontmatter> = {}): DeepDiveFrontmatter {
  return {
    id: 'why-z-index-ignores-you',
    title: 'Why your z-index loses',
    subtitle: 'How stacking contexts, compositing, and the top layer decide paint order.',
    issue_number: 1,
    piece_color: 'terracotta',
    concept_ids: ['css-stacking-context', 'browser-top-layer', 'gpu-compositor-layers'],
    proof_status: 'proven',
    published_at: '2026-12-01',
    reading_time_min: 14,
    figure_count: 8,
    ...overrides,
  };
}

function makeValidMdx(options: {
  figureCount?: number;
  claimCount?: number;
  badQuestion?: boolean;
  fillerWords?: number;
  mixForeignAndLocal?: boolean;
} = {}): string {
  const figureCount = options.figureCount ?? 8;
  const claimCount = options.claimCount ?? 25;
  const fillerWords = options.fillerWords ?? 1200;

  const claims: string[] = [];
  for (let i = 0; i < claimCount; i++) {
    const id =
      options.mixForeignAndLocal && i % 2 === 0
        ? `css-stacking-context/claim-${i}`
        : `local-claim-${i}`;
    claims.push(`<C id="${id}">Claim number ${i} holds across engines.</C>`);
  }

  const figures: string[] = [];
  for (let i = 0; i < figureCount; i++) {
    const q =
      options.badQuestion && i === 0
        ? 'Not a question'
        : `Which layer paints on top in case ${i}?`;
    const expId = i < 3 ? `exclusive-exp-${i}` : `shared-exp-${i}`;
    const slice = claims.slice(
      Math.floor((i * claims.length) / figureCount),
      Math.floor(((i + 1) * claims.length) / figureCount)
    );
    figures.push(
      `## Section ${i + 1}\n\n<Figure experiment="${expId}" question="${q}">\n  <Step params={{ w: 300 }} variant="both">\n    ${slice.join(' ')}\n  </Step>\n</Figure>`
    );
  }

  const filler = Array.from({ length: fillerWords }, (_, i) => `word${i}`).join(' ');
  return `${figures.join('\n\n')}\n\n${filler}\n`;
}

function makeExperimentUsage(id: string): Record<string, string[]> {
  return {
    'exclusive-exp-0': [id],
    'exclusive-exp-1': [id],
    'exclusive-exp-2': [id],
    'shared-exp-3': [id, 'other-concept'],
    'shared-exp-4': [id, 'other-concept'],
    'shared-exp-5': [id, 'other-concept'],
    'shared-exp-6': [id, 'other-concept'],
    'shared-exp-7': [id, 'other-concept'],
  };
}

describe('checkDeepDiveThresholds', () => {
  it('passes when every threshold is satisfied (mixed local and foreign claims)', () => {
    const id = 'why-z-index-ignores-you';
    const mdx = makeValidMdx({ mixForeignAndLocal: true });
    const stats = extractDeepDiveAstStats(id, mdx);
    expect(stats.distinctClaimIds.length).toBe(25);
    expect(stats.distinctClaimIds.some((c) => c.startsWith('css-stacking-context/'))).toBe(true);
    expect(stats.distinctClaimIds.some((c) => c.startsWith(`${id}/`))).toBe(true);

    const claimStatuses = Object.fromEntries(stats.distinctClaimIds.map((c) => [c, 'proven' as const]));
    const report = checkDeepDiveThresholds({
      id,
      mdx,
      frontmatter: makeFrontmatter({
        reading_time_min: computeDeepDiveReadingTimeMin(stats.wordCount, stats.figures.length),
      }),
      claimStatuses,
      experimentUsage: makeExperimentUsage(id),
      conceptOrderOk: true,
      uncoveredSentences: 0,
    });
    expect(report.ok).toBe(true);
    expect(report.failures).toEqual([]);
  });

  it('fails when fewer than 8 figures are present', () => {
    const id = 'why-z-index-ignores-you';
    const mdx = makeValidMdx({ figureCount: 7 });
    const report = checkDeepDiveThresholds({
      id,
      mdx,
      frontmatter: makeFrontmatter(),
      claimStatuses: {},
      experimentUsage: makeExperimentUsage(id),
      conceptOrderOk: true,
      uncoveredSentences: 0,
    });
    expect(report.ok).toBe(false);
    expect(report.failures.some((f) => f.rule === 'figure-count')).toBe(true);
  });

  it('fails when fewer than 25 distinct claims are referenced', () => {
    const id = 'why-z-index-ignores-you';
    const mdx = makeValidMdx({ claimCount: 24 });
    const report = checkDeepDiveThresholds({
      id,
      mdx,
      frontmatter: makeFrontmatter(),
      claimStatuses: {},
      experimentUsage: makeExperimentUsage(id),
      conceptOrderOk: true,
      uncoveredSentences: 0,
    });
    expect(report.ok).toBe(false);
    expect(report.failures.some((f) => f.rule === 'claim-count')).toBe(true);
  });

  it('fails when claimStatuses is provided and any claim is not proven', () => {
    const id = 'why-z-index-ignores-you';
    const mdx = makeValidMdx();
    const stats = extractDeepDiveAstStats(id, mdx);
    const claimStatuses = Object.fromEntries(stats.distinctClaimIds.map((c) => [c, 'proven' as const]));
    claimStatuses[stats.distinctClaimIds[0]] = 'stale' as never;
    const report = checkDeepDiveThresholds({
      id,
      mdx,
      frontmatter: makeFrontmatter(),
      claimStatuses,
      experimentUsage: makeExperimentUsage(id),
      conceptOrderOk: true,
      uncoveredSentences: 0,
    });
    expect(report.ok).toBe(false);
    expect(report.failures.some((f) => f.rule === 'claim-status')).toBe(true);
  });

  it('skips claimStatuses check when empty object is passed (validate:content mode)', () => {
    const id = 'why-z-index-ignores-you';
    const mdx = makeValidMdx();
    const report = checkDeepDiveThresholds({
      id,
      mdx,
      frontmatter: makeFrontmatter(),
      claimStatuses: {},
      experimentUsage: makeExperimentUsage(id),
      conceptOrderOk: true,
      uncoveredSentences: 0,
    });
    expect(report.ok).toBe(true);
  });

  it('fails when fewer than 3 exclusive experiments are used', () => {
    const id = 'why-z-index-ignores-you';
    const mdx = makeValidMdx();
    const usage = makeExperimentUsage(id);
    usage['exclusive-exp-2'] = [id, 'another-page'];
    const report = checkDeepDiveThresholds({
      id,
      mdx,
      frontmatter: makeFrontmatter(),
      claimStatuses: {},
      experimentUsage: usage,
      conceptOrderOk: true,
      uncoveredSentences: 0,
    });
    expect(report.ok).toBe(false);
    expect(report.failures.some((f) => f.rule === 'new-experiments')).toBe(true);
  });

  it('fails when conceptOrderOk is false', () => {
    const id = 'why-z-index-ignores-you';
    const mdx = makeValidMdx();
    const report = checkDeepDiveThresholds({
      id,
      mdx,
      frontmatter: makeFrontmatter(),
      claimStatuses: {},
      experimentUsage: makeExperimentUsage(id),
      conceptOrderOk: false,
      uncoveredSentences: 0,
    });
    expect(report.ok).toBe(false);
    expect(report.failures.some((f) => f.rule === 'concept-order')).toBe(true);
  });

  it('fails when uncoveredSentences is non-zero', () => {
    const id = 'why-z-index-ignores-you';
    const mdx = makeValidMdx();
    const report = checkDeepDiveThresholds({
      id,
      mdx,
      frontmatter: makeFrontmatter(),
      claimStatuses: {},
      experimentUsage: makeExperimentUsage(id),
      conceptOrderOk: true,
      uncoveredSentences: 1,
    });
    expect(report.ok).toBe(false);
    expect(report.failures.some((f) => f.rule === 'uncovered-sentences')).toBe(true);
  });

  it('fails when computed reading time is outside 12..35 min', () => {
    const id = 'why-z-index-ignores-you';
    const tooShort = makeValidMdx({ fillerWords: 50 });
    const shortReport = checkDeepDiveThresholds({
      id,
      mdx: tooShort,
      frontmatter: makeFrontmatter(),
      claimStatuses: {},
      experimentUsage: makeExperimentUsage(id),
      conceptOrderOk: true,
      uncoveredSentences: 0,
    });
    expect(shortReport.ok).toBe(false);
    expect(shortReport.failures.some((f) => f.rule === 'reading-time')).toBe(true);
  });

  it('fails when a figure question does not end with "?"', () => {
    const id = 'why-z-index-ignores-you';
    const mdx = makeValidMdx({ badQuestion: true });
    const report = checkDeepDiveThresholds({
      id,
      mdx,
      frontmatter: makeFrontmatter(),
      claimStatuses: {},
      experimentUsage: makeExperimentUsage(id),
      conceptOrderOk: true,
      uncoveredSentences: 0,
    });
    expect(report.ok).toBe(false);
    expect(report.failures.some((f) => f.rule === 'figure-question')).toBe(true);
  });
});
