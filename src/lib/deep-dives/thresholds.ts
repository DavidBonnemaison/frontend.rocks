import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMdx from 'remark-mdx';
import remarkGfm from 'remark-gfm';
import { toString } from 'mdast-util-to-string';
import type { ClaimStatus } from '@/lib/proof/claim-schema';
import { toClaimId } from '@/lib/proof/coverage/claim-refs';
import type { DeepDiveFrontmatter } from './schema';

export const MIN_DEEP_DIVE_FIGURES = 8;
export const MIN_DEEP_DIVE_CLAIMS = 25;
export const MIN_DEEP_DIVE_NEW_EXPERIMENTS = 3;
export const MIN_DEEP_DIVE_READING_MIN = 12;
export const MAX_DEEP_DIVE_READING_MIN = 35;
export const DEEP_DIVE_WORDS_PER_MINUTE = 230;

export interface DeepDiveThresholdFailure {
  rule: string;
  detail: string;
}

export interface DeepDiveThresholdReport {
  id: string;
  ok: boolean;
  failures: DeepDiveThresholdFailure[];
}

export interface DeepDiveFigureAstInfo {
  experiment: string | null;
  question: string | null;
  line: number;
}

export interface DeepDiveAstStats {
  figures: DeepDiveFigureAstInfo[];
  distinctClaimIds: string[];
  wordCount: number;
}

interface GenericAstNode {
  type: string;
  name?: string | null;
  value?: unknown;
  attributes?: Array<{ type: string; name?: string; value?: unknown }>;
  children?: GenericAstNode[];
  position?: { start?: { line?: number } };
}

function getStringAttr(node: GenericAstNode, attrName: string): string | null {
  if (!Array.isArray(node.attributes)) return null;
  for (const attr of node.attributes) {
    if (attr.type === 'mdxJsxAttribute' && attr.name === attrName && typeof attr.value === 'string') {
      return attr.value;
    }
  }
  return null;
}

/** Parses MDX body (without frontmatter) using remark-parse + remark-mdx to extract figures, claims, and word count. */
export function extractDeepDiveAstStats(id: string, mdxBody: string): DeepDiveAstStats {
  const tree = unified().use(remarkParse).use(remarkMdx).use(remarkGfm).parse(mdxBody);
  const figures: DeepDiveFigureAstInfo[] = [];
  const claimIds = new Set<string>();

  function walk(node: GenericAstNode): void {
    if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
      if (node.name === 'Figure') {
        figures.push({
          experiment: getStringAttr(node, 'experiment'),
          question: getStringAttr(node, 'question'),
          line: node.position?.start?.line ?? 1,
        });
      } else if (node.name === 'C') {
        const ref = getStringAttr(node, 'id');
        if (ref && ref.trim().length > 0) {
          claimIds.add(toClaimId(id, ref.trim()));
        }
      }
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        walk(child);
      }
    }
  }

  walk(tree as unknown as GenericAstNode);

  const plainText = toString(tree).trim();
  const wordCount = plainText.length === 0 ? 0 : plainText.split(/\s+/).filter(Boolean).length;

  return {
    figures,
    distinctClaimIds: [...claimIds].sort(),
    wordCount,
  };
}

/** Computes reading time in minutes: words / 230 + 1 minute per figure, rounded to nearest integer. */
export function computeDeepDiveReadingTimeMin(wordCount: number, figureCount: number): number {
  return Math.round(wordCount / DEEP_DIVE_WORDS_PER_MINUTE + figureCount);
}

export function checkDeepDiveThresholds(input: {
  id: string;
  mdx: string;
  frontmatter: DeepDiveFrontmatter;
  claimStatuses: Record<string, ClaimStatus | null>;
  experimentUsage: Record<string, string[]>;
  conceptOrderOk: boolean;
  uncoveredSentences: number;
}): DeepDiveThresholdReport {
  const { id, mdx, frontmatter, claimStatuses, experimentUsage, conceptOrderOk, uncoveredSentences } =
    input;
  const failures: DeepDiveThresholdFailure[] = [];

  const stats = extractDeepDiveAstStats(id, mdx);
  const figureCount = stats.figures.length;

  if (figureCount < MIN_DEEP_DIVE_FIGURES) {
    failures.push({
      rule: 'figure-count',
      detail: `Expected at least ${MIN_DEEP_DIVE_FIGURES} <Figure> elements, found ${figureCount}.`,
    });
  }

  if (stats.distinctClaimIds.length < MIN_DEEP_DIVE_CLAIMS) {
    failures.push({
      rule: 'claim-count',
      detail: `Expected at least ${MIN_DEEP_DIVE_CLAIMS} distinct <C> claims, found ${stats.distinctClaimIds.length}.`,
    });
  }

  // Claim statuses check: skipped when claimStatuses is empty (e.g. validate:content).
  if (Object.keys(claimStatuses).length > 0) {
    const unproven = stats.distinctClaimIds.filter((cid) => claimStatuses[cid] !== 'proven');
    if (unproven.length > 0) {
      failures.push({
        rule: 'claim-status',
        detail: `${unproven.length} referenced claim(s) are not proven: ${unproven.slice(0, 5).join(', ')}${unproven.length > 5 ? '…' : ''}.`,
      });
    }
  }

  // New experiments: distinct <Figure experiment="..."> used by no other page.
  const figureExperiments = new Set<string>();
  for (const fig of stats.figures) {
    if (fig.experiment) {
      figureExperiments.add(fig.experiment);
    }
  }
  const newExperiments = [...figureExperiments].filter((expId) => {
    const pages = experimentUsage[expId] ?? [];
    return pages.every((p) => p === id);
  });
  if (newExperiments.length < MIN_DEEP_DIVE_NEW_EXPERIMENTS) {
    failures.push({
      rule: 'new-experiments',
      detail: `Expected at least ${MIN_DEEP_DIVE_NEW_EXPERIMENTS} exclusive experiments not used by any other page, found ${newExperiments.length}.`,
    });
  }

  if (!conceptOrderOk) {
    failures.push({
      rule: 'concept-order',
      detail: 'concept_ids order violates concept requires prerequisites.',
    });
  }

  if (uncoveredSentences !== 0) {
    failures.push({
      rule: 'uncovered-sentences',
      detail: `Expected 0 uncovered factual sentences, found ${uncoveredSentences}.`,
    });
  }

  const computedReadingTime = computeDeepDiveReadingTimeMin(stats.wordCount, figureCount);
  if (
    computedReadingTime < MIN_DEEP_DIVE_READING_MIN ||
    computedReadingTime > MAX_DEEP_DIVE_READING_MIN
  ) {
    failures.push({
      rule: 'reading-time',
      detail: `Computed reading time is ${computedReadingTime} min (words=${stats.wordCount}, figures=${figureCount}); expected ${MIN_DEEP_DIVE_READING_MIN} to ${MAX_DEEP_DIVE_READING_MIN} min.`,
    });
  } else if (
    frontmatter.reading_time_min < MIN_DEEP_DIVE_READING_MIN ||
    frontmatter.reading_time_min > MAX_DEEP_DIVE_READING_MIN
  ) {
    failures.push({
      rule: 'reading-time',
      detail: `Frontmatter reading_time_min is ${frontmatter.reading_time_min}; expected ${MIN_DEEP_DIVE_READING_MIN} to ${MAX_DEEP_DIVE_READING_MIN} min.`,
    });
  }

  for (const fig of stats.figures) {
    if (!fig.question || !fig.question.trim().endsWith('?')) {
      failures.push({
        rule: 'figure-question',
        detail: `<Figure> at line ${fig.line} must have a question attribute ending with "?".`,
      });
    }
  }

  return {
    id,
    ok: failures.length === 0,
    failures,
  };
}
