import {
  getAllAutopsies,
  getAllConcepts,
  getAllLabs,
  getAllMyths,
  type LoadedAutopsy,
  type LoadedConcept,
  type LoadedMyth,
} from './content-loader';
import { verdictLabel } from './myths/verdict';
import {
  getAllSymptoms,
  primarySignatureText,
  type LoadedSymptom,
} from './symptoms/loader';
import { formatFailureModeLabel } from './ui-strings';
import { extractVsPairs, type VsPair } from './vs-pairs';
import type { SearchItem } from './search';

export interface ResolvedLabParent {
  kind: 'concept' | 'autopsy';
  id: string;
  href: string;
  label: string;
}

export function resolveLabParent(
  labId: string,
  conceptsInput?: LoadedConcept[],
  autopsiesInput?: LoadedAutopsy[]
): ResolvedLabParent | null {
  const concepts = conceptsInput ?? getAllConcepts();
  const concept = concepts.find((c) => (c.frontmatter.lab_id ?? c.frontmatter.id) === labId);
  if (concept) {
    return {
      kind: 'concept',
      id: concept.frontmatter.id,
      href: `/concepts/${concept.frontmatter.id}/#lab`,
      label: concept.frontmatter.title,
    };
  }

  const autopsies = autopsiesInput ?? getAllAutopsies();
  const autopsy = autopsies.find((a) => (a.frontmatter.lab_id ?? a.frontmatter.id) === labId);
  if (autopsy) {
    return {
      kind: 'autopsy',
      id: autopsy.frontmatter.id,
      href: `/autopsies/${autopsy.frontmatter.id}/#failure-simulator`,
      label: autopsy.frontmatter.title,
    };
  }

  return null;
}

export interface BuildSearchIndexOptions {
  includeStaticPages?: boolean;
  /** Replace the corresponding loader call (used to pass only published content). */
  conceptsInput?: LoadedConcept[];
  autopsiesInput?: LoadedAutopsy[];
  symptomsInput?: LoadedSymptom[];
  vsPairsInput?: VsPair[];
  mythsInput?: LoadedMyth[];
}

export function buildStaticSearchEntries(): SearchItem[] {
  return [
    {
      kind: 'agent',
      id: 'agents-ecosystem',
      title: 'AI Agents, Audit Skill & MCP Server',
      subtitle:
        'Install frontend-rocks-audit, connect the hosted MCP endpoint in Cursor, Claude Code, or Antigravity, and consume llms.txt & audit-rules.json.',
      href: '/for-agents/',
      keywords:
        'agents for-agents mcp skill audit llms.txt llms-full.txt graph.json audit-rules.json cursor claude antigravity frontend-rocks-audit hosted mcp endpoint',
      searchText:
        'agents for-agents mcp server skill audit frontend-rocks-audit hosted mcp endpoint llms.txt llms-full.txt graph.json audit-rules.json cursor claude code antigravity diagnose_symptom get_concept_internals check_pattern_obsolescence find_related_autopsy markdown twins',
      badge: 'For Agents · MCP',
    },
  ];
}

export function buildSearchIndex(options: BuildSearchIndexOptions = {}): SearchItem[] {
  const concepts = options.conceptsInput ?? getAllConcepts();
  const autopsies = options.autopsiesInput ?? getAllAutopsies();
  const symptoms = options.symptomsInput ?? getAllSymptoms();
  const labs = getAllLabs();
  const vsPairs = options.vsPairsInput ?? extractVsPairs(concepts, autopsies);
  const myths = options.mythsInput ?? getAllMyths();

  const inDegreeMap = new Map<string, number>();
  for (const c of concepts) {
    for (const rel of c.frontmatter.relations) {
      inDegreeMap.set(rel.target_id, (inDegreeMap.get(rel.target_id) ?? 0) + 1);
    }
  }

  const items: SearchItem[] = [];

  for (const a of autopsies) {
    const traversedIds = a.frontmatter.traversed_concepts.map((tc) => tc.concept_id).join(' ');
    const failureLabel = formatFailureModeLabel(a.frontmatter.failure_mode);
    const cf = a.frontmatter.case_file;
    const keywords = `${a.frontmatter.failure_mode} ${failureLabel} ${cf.how_to_spot} ${traversedIds}`;

    items.push({
      kind: 'autopsy',
      id: a.frontmatter.id,
      title: a.frontmatter.title,
      subtitle: a.frontmatter.symptom,
      href: `/autopsies/${a.frontmatter.id}/`,
      keywords,
      searchText:
        `${a.frontmatter.id} ${a.frontmatter.title} ${a.frontmatter.symptom} ${keywords} ${cf.trigger} ${cf.root_cause} ${cf.fix}`.toLowerCase(),
      badge: `Autopsy #${String(a.frontmatter.case_number).padStart(2, '0')}`,
    });
  }

  for (const s of symptoms) {
    const fm = s.frontmatter;
    const sig = primarySignatureText(fm);
    const keywords = [sig, fm.id, ...fm.keywords].filter(Boolean).join(' ');
    items.push({
      kind: 'symptom',
      id: fm.id,
      title: fm.title,
      subtitle: fm.summary,
      href: `/symptoms/${fm.id}/`,
      keywords,
      searchText:
        `${fm.id} ${fm.title} ${sig} ${fm.summary} ${fm.keywords.join(' ')} ${fm.concept_ids.join(' ')} ${fm.autopsy_ids.join(' ')}`.toLowerCase(),
      badge: 'Symptom',
    });
  }

  for (const c of concepts) {
    const kw = c.frontmatter.keywords?.join(' ') ?? '';
    items.push({
      kind: 'concept',
      id: c.frontmatter.id,
      title: c.frontmatter.title,
      subtitle: c.frontmatter.summary_tldr,
      href: `/concepts/${c.frontmatter.id}/`,
      keywords: kw,
      searchText:
        `${c.frontmatter.id} ${c.frontmatter.title} ${c.frontmatter.summary_tldr} ${c.frontmatter.domain} ${kw}`.toLowerCase(),
      badge: 'Concept',
      domain: c.frontmatter.domain,
      inDegree: inDegreeMap.get(c.frontmatter.id) ?? 0,
    });
  }

  const publishedConceptIds = new Set(concepts.map((c) => c.frontmatter.id));
  const publishedAutopsyIds = new Set(autopsies.map((a) => a.frontmatter.id));
  const filtered = options.conceptsInput !== undefined || options.autopsiesInput !== undefined;

  for (const l of labs) {
    const parent = resolveLabParent(l.id, concepts, autopsies);
    if (!parent) {
      // With filtered inputs, the parent may simply be unpublished: skip the lab.
      if (filtered) continue;
      throw new Error(`Orphan lab "${l.id}" has no matching concept or autopsy parent.`);
    }
    const parentPublished =
      parent.kind === 'concept'
        ? publishedConceptIds.has(parent.id)
        : publishedAutopsyIds.has(parent.id);
    if (!parentPublished) continue;
    const keywords = `${l.type} ${parent.id}`;
    items.push({
      kind: 'lab',
      id: l.id,
      title: l.title,
      subtitle: l.description ?? l.type,
      href: parent.href,
      keywords,
      searchText:
        `${l.id} ${l.title} ${l.type} ${l.description ?? ''} ${parent.label} ${parent.id}`.toLowerCase(),
      badge: `Lab · ${l.type}`,
    });
  }

  for (const pair of vsPairs) {
    const title = `${pair.primary.frontmatter.title} vs ${pair.secondary.frontmatter.title}`;
    const keywords = `${pair.primary.frontmatter.id} ${pair.secondary.frontmatter.id} vs compare ${pair.relationType}`;
    items.push({
      kind: 'vs',
      id: pair.slug,
      title,
      subtitle: pair.note,
      href: `/vs/${pair.slug}/`,
      keywords,
      searchText:
        `${pair.slug} ${title} ${pair.note} ${pair.primary.frontmatter.summary_tldr} ${pair.secondary.frontmatter.summary_tldr}`.toLowerCase(),
      badge: 'Comparison',
    });
  }

  for (const m of myths) {
    const fm = m.frontmatter;
    const verdictText = verdictLabel(m.verdict);
    const keywords = `myth ${fm.id} ${fm.concept_ids.join(' ')} ${verdictText}`;
    items.push({
      kind: 'myth',
      id: fm.id,
      title: fm.title,
      subtitle: `${fm.belief} — ${verdictText}`,
      href: `/myths/${fm.id}/`,
      keywords,
      searchText: `${fm.id} ${fm.title} ${fm.belief} ${verdictText} ${fm.concept_ids.join(' ')}`.toLowerCase(),
      badge: `Myth #${String(fm.myth_number).padStart(2, '0')} · ${verdictText}`,
    });
  }

  if (options.includeStaticPages) {
    items.push(...buildStaticSearchEntries());
  }

  return items;
}
