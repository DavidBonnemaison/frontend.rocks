import fs from 'node:fs';
import path from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMdx from 'remark-mdx';
import remarkGfm from 'remark-gfm';
import matter from 'gray-matter';
import { SITE_ROOT } from '../paths';
import { getAllPageRefs } from './page-registry';

interface GenericAstNode {
  type: string;
  name?: string | null;
  attributes?: Array<{ type: string; name?: string; value?: unknown }>;
  children?: GenericAstNode[];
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

/** Extracts experiment ids referenced via `<Experiment id="...">` or `<Figure experiment="...">` in MDX. */
export function extractExperimentIdsFromMdx(rawMdx: string): string[] {
  const { content } = matter(rawMdx);
  const tree = unified().use(remarkParse).use(remarkMdx).use(remarkGfm).parse(content);
  const ids = new Set<string>();

  function walk(node: GenericAstNode): void {
    if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
      if (node.name === 'Experiment') {
        const id = getStringAttr(node, 'id');
        if (id) ids.add(id);
      } else if (node.name === 'Figure') {
        const exp = getStringAttr(node, 'experiment');
        if (exp) ids.add(exp);
      }
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        walk(child);
      }
    }
  }

  walk(tree as unknown as GenericAstNode);
  return [...ids].sort();
}

/**
 * Builds an inverted index `experimentId -> sorted pageIds[]` across all `proven` MDX pages
 * that reference `<Experiment id>` or `<Figure experiment>`.
 */
export function buildExperimentUsage(): Record<string, string[]> {
  const usage = new Map<string, Set<string>>();
  const { pages } = getAllPageRefs();

  for (const page of pages) {
    if (page.proofStatus !== 'proven' || !page.mdxPath) continue;
    const absPath = path.resolve(SITE_ROOT, page.mdxPath);
    if (!fs.existsSync(absPath)) continue;
    const raw = fs.readFileSync(absPath, 'utf-8');
    for (const expId of extractExperimentIdsFromMdx(raw)) {
      const set = usage.get(expId) ?? new Set<string>();
      set.add(page.id);
      usage.set(expId, set);
    }
  }

  const result: Record<string, string[]> = {};
  for (const [expId, pageIds] of [...usage.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    result[expId] = [...pageIds].sort();
  }
  return result;
}
