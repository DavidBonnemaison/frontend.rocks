import { execFileSync } from 'child_process';
import type { LoadedAutopsy, LoadedConcept, LoadedDeepDive, LoadedMyth } from './content-loader';
import { extractDeepDiveAstStats } from './deep-dives/thresholds';
import { engineVerdictLabel, verdictLabel } from './myths/verdict';
import { formatDomainLabel, formatFailureModeLabel, formatMaturityLabel } from './ui-strings';

export const SITE_URL = 'https://frontend.rocks';

export interface BuildInfo {
  commit: string;
  previousCommit: string | null;
  builtAt: string;
  context: string;
}

/**
 * Content of public/build-info.json. `previousCommit` is the commit in production
 * (DEPLOYED_COMMIT, set by ci-main-daily.yml), `context` is DEPLOY_CONTEXT or "local".
 */
export function buildBuildInfo(
  env: Record<string, string | undefined>,
  gitHead: string,
  now: Date = new Date(),
): BuildInfo {
  return {
    commit: gitHead,
    previousCommit: env.DEPLOYED_COMMIT?.trim() || null,
    builtAt: now.toISOString(),
    context: env.DEPLOY_CONTEXT?.trim() || 'local',
  };
}

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function getGitLastModified(filePath: string, fallbackDate: string): string {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cI', '--', filePath], {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (out) return out;
  } catch {
    // Fallback to frontmatter last_verified_at when git history is unavailable
  }
  return fallbackDate;
}

function cleanMdxBodyForMarkdown(body: string): string {
  // Remove self-closing or block JSX components if any appear outside fenced code blocks
  const lines = body.split('\n');
  const cleaned: string[] = [];
  let inFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      cleaned.push(line);
      continue;
    }
    if (!inFence && /^\s*<[A-Z][A-Za-z0-9]*[\s/>]/.test(line)) {
      continue;
    }
    cleaned.push(line);
  }

  return cleaned.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function buildConceptMarkdownTwin(
  concept: LoadedConcept,
  conceptTitles: Map<string, string>
): string {
  const { frontmatter, body } = concept;
  const prerequisites = frontmatter.relations
    .filter((r) => r.type === 'requires')
    .map((r) => {
      const title = conceptTitles.get(r.target_id) ?? r.target_id;
      return `- [${title}](${SITE_URL}/concepts/${r.target_id}.md): ${r.note}`;
    });

  const headerLines = [
    `# ${frontmatter.title}`,
    '',
    `- **Canonical URL:** ${SITE_URL}/concepts/${frontmatter.id}/`,
    `- **Domain:** ${formatDomainLabel(frontmatter.domain)}`,
    `- **Baseline / Maturity Status:** ${frontmatter.maturity_status ? formatMaturityLabel(frontmatter.maturity_status) : 'n/a (architecture pattern)'}`,
    `- **Last Verified:** ${frontmatter.last_verified_at}`,
    `- **TL;DR:** ${frontmatter.summary_tldr}`,
    '',
    ...(prerequisites.length > 0 ? ['## Prerequisites', ...prerequisites, ''] : []),
    '## Primary Sources',
    ...frontmatter.sources.map((src) => `- ${src}`),
    '',
    '---',
    '',
  ];

  return `${headerLines.join('\n')}${cleanMdxBodyForMarkdown(body)}\n`;
}

export function buildAutopsyMarkdownTwin(
  autopsy: LoadedAutopsy,
  conceptTitles: Map<string, string>
): string {
  const { frontmatter, body } = autopsy;
  const cf = frontmatter.case_file;
  const chain = [...frontmatter.traversed_concepts]
    .sort((a, b) => a.step_order - b.step_order)
    .map((tc) => {
      const title = conceptTitles.get(tc.concept_id) ?? tc.concept_id;
      return `${tc.step_order}. [${title}](${SITE_URL}/concepts/${tc.concept_id}.md): ${tc.role_in_chain}`;
    });

  const caseFileLines = [
    '## Case File',
    `- **Trigger:** ${cf.trigger}`,
    `- **Symptom:** ${cf.symptom}`,
    `- **Root cause:** ${cf.root_cause}`,
    ...cf.bad_fixes.map((b, i) => `- **Bad fix #${i + 1} (${b.label}):** ${b.outcome}`),
    `- **Fix:** ${cf.fix}`,
    `- **How to spot it:** ${cf.how_to_spot}`,
    ...(cf.deleted ? [`- **Deleted / Replaced:** ${cf.deleted}`] : []),
  ];

  const headerLines = [
    `# ${frontmatter.title}`,
    '',
    `- **Canonical URL:** ${SITE_URL}/autopsies/${frontmatter.id}/`,
    `- **Case:** #${String(frontmatter.case_number).padStart(2, '0')}`,
    `- **Failure Mode:** ${formatFailureModeLabel(frontmatter.failure_mode)}`,
    `- **Production Symptom:** ${frontmatter.symptom}`,
    `- **Last Verified:** ${frontmatter.last_verified_at}`,
    '',
    ...caseFileLines,
    '',
    '## Causal Chain',
    ...chain,
    '',
    '## Primary Sources',
    ...frontmatter.sources.map((src) => `- ${src}`),
    '',
    '---',
    '',
  ];

  return `${headerLines.join('\n')}${cleanMdxBodyForMarkdown(body)}\n`;
}

import { primarySignatureText, type LoadedSymptom } from './symptoms/loader';
import type { VsPair } from './vs-pairs';
import { splitProductionPitfalls, stripMarkdown } from './seo-schema';

export function buildVsMarkdownTwin(
  pair: VsPair,
  conceptTitles: Map<string, string>
): string {
  const { primary, secondary, relationType, note, relatedAutopsies, sources, dateModified } = pair;
  const pFm = primary.frontmatter;
  const sFm = secondary.frontmatter;
  const pPitfalls = splitProductionPitfalls(primary.sections.production_pitfalls);
  const sPitfalls = splitProductionPitfalls(secondary.sections.production_pitfalls);

  const pReqs = pFm.relations
    .filter((r) => r.type === 'requires')
    .map((r) => `${conceptTitles.get(r.target_id) ?? r.target_id} (${r.note})`)
    .join('; ');
  const sReqs = sFm.relations
    .filter((r) => r.type === 'requires')
    .map((r) => `${conceptTitles.get(r.target_id) ?? r.target_id} (${r.note})`)
    .join('; ');

  const lines = [
    `# ${pFm.title} vs ${sFm.title}`,
    '',
    `- **Canonical URL:** ${SITE_URL}/vs/${pair.slug}/`,
    `- **Relation:** ${relationType === 'replaces' ? 'Replaces' : 'Contrasts With'}`,
    `- **Last Verified:** ${dateModified}`,
    `- **Verdict:** ${note}`,
    '',
    '## Comparison Matrix',
    '',
    `| Dimension | ${pFm.title} | ${sFm.title} |`,
    '| :--- | :--- | :--- |',
    `| **Maturity** | ${pFm.maturity_status ? formatMaturityLabel(pFm.maturity_status) : 'n/a (architecture pattern)'} | ${sFm.maturity_status ? formatMaturityLabel(sFm.maturity_status) : 'n/a (architecture pattern)'} |`,
    `| **Domain** | ${formatDomainLabel(pFm.domain)} | ${formatDomainLabel(sFm.domain)} |`,
    `| **Mental Model** | ${pFm.summary_tldr} | ${sFm.summary_tldr} |`,
    `| **Prerequisites** | ${pReqs || 'None'} | ${sReqs || 'None'} |`,
    `| **When Not to Use** | ${stripMarkdown(pPitfalls.whenNotToUse || pPitfalls.mainPitfalls)} | ${stripMarkdown(sPitfalls.whenNotToUse || sPitfalls.mainPitfalls)} |`,
    '',
    `## ${pFm.title} — Under the Hood`,
    cleanMdxBodyForMarkdown(primary.sections.under_the_hood),
    '',
    `## ${sFm.title} — Under the Hood`,
    cleanMdxBodyForMarkdown(secondary.sections.under_the_hood),
    '',
    '## Interactive Labs & Dissections',
    `- [${pFm.title} Lab](${SITE_URL}/concepts/${pFm.id}/#lab) ([Markdown](${SITE_URL}/concepts/${pFm.id}.md))`,
    `- [${sFm.title} Lab](${SITE_URL}/concepts/${sFm.id}/#lab) ([Markdown](${SITE_URL}/concepts/${sFm.id}.md))`,
    ...(relatedAutopsies.length > 0
      ? [
          '',
          '## Related Architecture Autopsies',
          ...relatedAutopsies.map(
            (a) =>
              `- [${a.frontmatter.title}](${SITE_URL}/autopsies/${a.frontmatter.id}/) ([Markdown](${SITE_URL}/autopsies/${a.frontmatter.id}.md)): ${a.frontmatter.symptom}`
          ),
        ]
      : []),
    '',
    '## Primary Sources',
    ...sources.map((src) => `- ${src}`),
    '',
  ];

  return lines.join('\n');
}

export function buildDeepDiveMarkdownTwin(
  deepDive: LoadedDeepDive,
  conceptTitles: Map<string, string>
): string {
  const { frontmatter: fm, body } = deepDive;
  const stats = extractDeepDiveAstStats(fm.id, body);
  const conceptLines = fm.concept_ids.map((cid) => {
    const title = conceptTitles.get(cid) ?? cid;
    return `- [${title}](${SITE_URL}/concepts/${cid}.md)`;
  });
  const figureLines = stats.figures.map((fig, idx) => {
    const q = fig.question ?? `Figure ${idx + 1}`;
    const expLink = fig.experiment ? `${SITE_URL}/experiments/${fig.experiment}.json` : '';
    return expLink ? `${idx + 1}. ${q} ([Experiment: ${fig.experiment}](${expLink}))` : `${idx + 1}. ${q}`;
  });

  const headerLines = [
    `# ${fm.title}`,
    '',
    `- **Canonical URL:** ${SITE_URL}/deep-dives/${fm.id}/`,
    `- **Issue:** #${String(fm.issue_number).padStart(2, '0')}`,
    `- **Published:** ${fm.published_at}`,
    `- **Reading Time:** ${fm.reading_time_min} min (${fm.figure_count} figures)`,
    `- **Summary:** ${fm.subtitle}`,
    '',
    '## Concepts Covered',
    ...conceptLines,
    '',
    ...(figureLines.length > 0 ? ['## Figures & Experiments', ...figureLines, ''] : []),
    '---',
    '',
  ];

  const cleanedBody = body
    .replace(/<Figure\b[^>]*>/g, '')
    .replace(/<\/Figure>/g, '')
    .replace(/<Step\b[^>]*>/g, '')
    .replace(/<\/Step>/g, '')
    .replace(/<\/?(?:C|Advice|Story)\b[^>]*>/g, '');

  return `${headerLines.join('\n')}${cleanMdxBodyForMarkdown(cleanedBody)}\n`;
}

export function buildMythMarkdownTwin(
  myth: LoadedMyth,
  conceptTitles: Map<string, string>
): string {
  const { frontmatter: fm, body, verdict, verdictByEngine } = myth;
  const conceptLines = fm.concept_ids.map((cid) => {
    const title = conceptTitles.get(cid) ?? cid;
    return `- [${title}](${SITE_URL}/concepts/${cid}.md)`;
  });
  const sourceLines = fm.sources.map((src) => {
    const licensePart = src.license ? ` (${src.license})` : '';
    if (src.via === 'stackexchange-api') {
      return `- [${src.pageTitle}](${src.url}) (${src.site}${licensePart}): An answer on Stack Overflow asserts this.`;
    }
    return `- [${src.pageTitle}](${src.url}) (${src.site}${licensePart}): "${src.quote ?? ''}"`;
  });

  const headerLines = [
    `# ${fm.title}`,
    '',
    `- **Canonical URL:** ${SITE_URL}/myths/${fm.id}/`,
    `- **Myth:** #${String(fm.myth_number).padStart(2, '0')}`,
    `- **Belief:** "${fm.belief}"`,
    `- **Verdict:** ${verdictLabel(verdict)} (Chromium: ${engineVerdictLabel(verdictByEngine.chromium)}, Firefox: ${engineVerdictLabel(verdictByEngine.firefox)}, WebKit: ${engineVerdictLabel(verdictByEngine.webkit)})`,
    `- **Published:** ${fm.published_at}`,
    '',
    '## Where This Circulates',
    ...sourceLines,
    '',
    '## Related Concepts',
    ...conceptLines,
    '',
    '---',
    '',
  ];

  const cleanedBody = body.replace(/<\/?(?:C|Advice|Story)\b[^>]*>/g, '');
  return `${headerLines.join('\n')}${cleanMdxBodyForMarkdown(cleanedBody)}\n`;
}

export function buildLlmsTxt(params: {
  concepts: LoadedConcept[];
  autopsies: LoadedAutopsy[];
  vsPairs?: VsPair[];
  productionSymptoms?: LoadedSymptom[];
  deepDives?: LoadedDeepDive[];
  myths?: LoadedMyth[];
}): string {
  const {
    concepts,
    autopsies,
    vsPairs = [],
    productionSymptoms = [],
    deepDives = [],
    myths = [],
  } = params;

  const lines = [
    '# frontend.rocks',
    '',
    '> Interactive frontend engineering knowledge graph: browser internals, problem genealogy, architecture autopsies, and curated technical watch.',
    '',
    ...(deepDives.length > 0
      ? [
          '## Deep Dives',
          ...deepDives.map(
            (d) =>
              `- [#${String(d.frontmatter.issue_number).padStart(2, '0')} ${d.frontmatter.title}](${SITE_URL}/deep-dives/${d.frontmatter.id}.md) ([HTML](${SITE_URL}/deep-dives/${d.frontmatter.id}/)): ${d.frontmatter.subtitle} (${d.frontmatter.reading_time_min} min, ${d.frontmatter.figure_count} figures)`
          ),
          '',
        ]
      : []),
    ...(myths.length > 0
      ? [
          '## Myths',
          ...myths.map(
            (m) =>
              `- [#${String(m.frontmatter.myth_number).padStart(2, '0')} ${m.frontmatter.title}](${SITE_URL}/myths/${m.frontmatter.id}.md) ([HTML](${SITE_URL}/myths/${m.frontmatter.id}/)): "${m.frontmatter.belief}" — Verdict: ${verdictLabel(m.verdict)}`
          ),
          '',
        ]
      : []),
    ...(productionSymptoms.length > 0
      ? [
          '## Symptom Triggers & Production Symptom Hubs',
          ...productionSymptoms.map((ps) => {
            const fm = ps.frontmatter;
            const sig = primarySignatureText(fm);
            return sig
              ? `- [${fm.title}](${SITE_URL}/symptoms/${fm.id}/): ${fm.summary} (Signature: ${sig})`
              : `- [${fm.title}](${SITE_URL}/symptoms/${fm.id}/): ${fm.summary}`;
          }),
          '',
        ]
      : []),
    ...(concepts.length > 0
      ? [
          '## Concepts',
          ...concepts.map(
            (c) =>
              `- [${c.frontmatter.title}](${SITE_URL}/concepts/${c.frontmatter.id}.md) ([HTML](${SITE_URL}/concepts/${c.frontmatter.id}/)): ${c.frontmatter.summary_tldr} (${c.frontmatter.domain}, ${c.frontmatter.maturity_status ?? 'n/a (architecture pattern)'}) · Anchors: [Under the Hood](${SITE_URL}/concepts/${c.frontmatter.id}/#under-the-hood), [Production Pitfalls](${SITE_URL}/concepts/${c.frontmatter.id}/#production-pitfalls)`
          ),
          '',
        ]
      : []),
    ...(vsPairs.length > 0
      ? [
          '## Comparative Trade-Offs (/vs/)',
          `- [Compare Primitives Hub](${SITE_URL}/vs/): Filterable index of all ${vsPairs.length} mechanical X vs Y comparisons (Replaces Legacy & Contrasts With).`,
          ...vsPairs.map(
            (p) =>
              `- [${p.primary.frontmatter.title} vs ${p.secondary.frontmatter.title}](${SITE_URL}/vs/${p.slug}.md) ([HTML](${SITE_URL}/vs/${p.slug}/)): ${p.note}`
          ),
          '',
        ]
      : []),
    ...(autopsies.length > 0
      ? [
          '## Architecture Autopsies',
          ...autopsies.map(
            (a) =>
              `- [${a.frontmatter.title}](${SITE_URL}/autopsies/${a.frontmatter.id}.md) ([HTML](${SITE_URL}/autopsies/${a.frontmatter.id}/)): Symptom: ${a.frontmatter.symptom} (${a.frontmatter.failure_mode}) · Anchor: [Architectural Fix](${SITE_URL}/autopsies/${a.frontmatter.id}/#architectural-fix)`
          ),
          '',
        ]
      : []),
    '## Machine-Readable Exports',
    `- [Full Knowledge Base](${SITE_URL}/llms-full.txt)`,
    `- [Directed Knowledge Graph JSON](${SITE_URL}/graph.json)`,
    `- [Frontend Audit Rules JSON](${SITE_URL}/audit-rules.json)`,
    `- [Weekly Digest RSS](${SITE_URL}/rss.xml)`,
    `- [XML Sitemap](${SITE_URL}/sitemap.xml)`,
    '',
  ];

  return lines.join('\n');
}

export function buildRobotsTxt(): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /dev/',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    '',
    'User-agent: Google-Extended',
    'Allow: /',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    `# LLMs-Txt: ${SITE_URL}/llms.txt`,
    '',
  ].join('\n');
}

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
}

export function buildSitemapXml(entries: SitemapEntry[]): string {
  const urls = entries
    .map((entry) => {
      const parts = [
        `    <loc>${escapeXml(entry.loc)}</loc>`,
        entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '',
        entry.changefreq ? `    <changefreq>${entry.changefreq}</changefreq>` : '',
        entry.priority ? `    <priority>${entry.priority}</priority>` : '',
      ].filter(Boolean);
      return `  <url>\n${parts.join('\n')}\n  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}
