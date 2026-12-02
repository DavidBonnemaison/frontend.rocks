import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { getAllAutopsies, getAllConcepts, getAllDeepDives, getAllMyths } from '../src/lib/content-loader';
import { isListingIndexable } from '../src/lib/publication';
import { selectPublishableContent } from '../src/lib/publishable-content';
import {
  buildAutopsyMarkdownTwin,
  buildConceptMarkdownTwin,
  buildDeepDiveMarkdownTwin,
  buildLlmsTxt,
  buildMythMarkdownTwin,
  buildRobotsTxt,
  buildSitemapXml,
  buildBuildInfo,
  buildVsMarkdownTwin,
  escapeXml,
  getGitLastModified,
  SITE_URL,
  type SitemapEntry,
} from '../src/lib/seo-exports';
import {
  renderAutopsyCoverPng,
  renderAutopsyOgPng,
  renderConceptOgPng,
  renderDefaultOgPng,
  renderMythOgPng,
  renderSymptomOgPng,
  renderVsOgPng,
} from '../src/lib/og-generator';
import { verdictLabel } from '../src/lib/myths/verdict';
import { extractVsPairs } from '../src/lib/vs-pairs';
import { getAllSymptoms } from '../src/lib/symptoms/loader';
import { buildSearchIndex } from '../src/lib/search-index';
import { PUBLIC_DIR, SITE_ROOT } from '../src/lib/paths';
import { parseCliArgs } from '../src/lib/cli-args';
import { buildIndexNowPending } from '../src/lib/indexnow';
import { buildAuditRulesCatalog, renderAuditCatalogMarkdown } from '../src/lib/audit-rules';
import { experimentBuildDir } from '../src/lib/proof/experiment-bundles';
import { getAllPublishedClaimEntries } from '../src/lib/proof/published-claims';
import { buildPublicProofExports, stableJsonStringify } from '../src/lib/proof/public-export-schema';
import { getProofResults } from '../src/lib/proof/results-loader';
import { generateRedirectsFile } from './build-redirects';
import { writeMapLayoutFile } from './design/build-map-layout';

const PUBLIC_SKILL_REFS_DIR = path.join(process.cwd(), 'packages', 'public-skill', 'references');

function exportProofData(): {
  publishedClaims: ReturnType<typeof getAllPublishedClaimEntries>;
  resultsCount: number;
} {
  const latest = getProofResults();
  const publishedClaims = getAllPublishedClaimEntries();
  const { resultsExport, claimsExport, publishedExperimentIds } = buildPublicProofExports({
    siteUrl: SITE_URL,
    latest,
    publishedClaims,
  });

  const dataDir = path.join(PUBLIC_DIR, 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'results.json'), stableJsonStringify(resultsExport));
  fs.writeFileSync(path.join(dataDir, 'claims.json'), stableJsonStringify(claimsExport));

  // Copy compiled bundles for published experiments to public/experiments/ for on-click fallback (>200 KiB).
  const buildDir = experimentBuildDir();
  if (publishedExperimentIds.length > 0 && fs.existsSync(buildDir)) {
    const publicExpDir = path.join(PUBLIC_DIR, 'experiments');
    fs.mkdirSync(publicExpDir, { recursive: true });
    for (const expId of publishedExperimentIds) {
      const src = path.join(buildDir, `${expId}.json`);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(publicExpDir, `${expId}.json`));
      }
    }
  }

  return { publishedClaims, resultsCount: Object.keys(resultsExport.claims).length };
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2), { 'skip-og': 'boolean' });
  // OG images are the slow part of the build: PR builds and `npm run dev` skip them.
  const skipOg = args['skip-og'] === true || process.env.EXPORTS_SKIP_OG === '1';
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });

  // Written first: the daily deploy workflow reads the deployed commit from /build-info.json.
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: SITE_ROOT, encoding: 'utf8' }).trim();
  fs.writeFileSync(
    path.join(PUBLIC_DIR, 'build-info.json'),
    JSON.stringify(buildBuildInfo(process.env, commit), null, 2) + '\n'
  );
  const allConcepts = getAllConcepts();
  const allAutopsies = getAllAutopsies();
  const allSymptoms = getAllSymptoms();
  const allDeepDives = getAllDeepDives();
  const allMyths = getAllMyths();
  const { concepts, autopsies, symptoms, vsPairs, deepDives, myths } = selectPublishableContent({
    concepts: allConcepts,
    autopsies: allAutopsies,
    symptoms: allSymptoms,
    deepDives: allDeepDives,
    myths: allMyths,
  });
  const allVsPairs = extractVsPairs(allConcepts, allAutopsies);

  // Titles are only used to label links, not to publish: built on every concept.
  const conceptTitles = new Map(allConcepts.map((c) => [c.frontmatter.id, c.frontmatter.title]));

  // 1. Enriched llms.txt
  const llmsTxt = buildLlmsTxt({
    concepts,
    autopsies,
    vsPairs,
    productionSymptoms: symptoms,
    deepDives,
    myths,
  });
  fs.writeFileSync(path.join(PUBLIC_DIR, 'llms.txt'), llmsTxt);

  // 2. llms-full.txt
  const fullBlocks = concepts.map((c) => {
    const rels = c.frontmatter.relations
      .map((r) => `  - ${r.type} -> ${r.target_id}: ${r.note}`)
      .join('\n');
    return [
      `# ${c.frontmatter.title} (${c.frontmatter.id})`,
      `Domain: ${c.frontmatter.domain} | Maturity: ${c.frontmatter.maturity_status ?? 'n/a (architecture pattern)'} | Verified: ${c.frontmatter.last_verified_at}`,
      `TL;DR: ${c.frontmatter.summary_tldr}`,
      rels ? `Relations:\n${rels}` : '',
      '',
      '## Under the Hood',
      c.sections.under_the_hood,
      '',
      '## Production Pitfalls',
      c.sections.production_pitfalls,
      '',
      '---',
      '',
    ]
      .filter(Boolean)
      .join('\n');
  });

  const autopsyBlocks = autopsies.map((a) => {
    const cf = a.frontmatter.case_file;
    const chain = a.frontmatter.traversed_concepts
      .map((tc) => `  ${tc.step_order}. ${tc.concept_id}: ${tc.role_in_chain}`)
      .join('\n');
    return [
      `# ${a.frontmatter.title} (${a.frontmatter.id})`,
      `Case #${String(a.frontmatter.case_number).padStart(2, '0')} | Failure Mode: ${a.frontmatter.failure_mode} | Verified: ${a.frontmatter.last_verified_at}`,
      `Symptom: ${a.frontmatter.symptom}`,
      `Causal Chain:\n${chain}`,
      '',
      '## Case File',
      `Trigger: ${cf.trigger}`,
      `Root cause: ${cf.root_cause}`,
      ...cf.bad_fixes.map((b, i) => `Bad fix #${i + 1} (${b.label}): ${b.outcome}`),
      `Fix: ${cf.fix}`,
      `How to spot it: ${cf.how_to_spot}`,
      ...(cf.deleted ? [`Deleted / Replaced: ${cf.deleted}`] : []),
      '',
      '## The Incident',
      a.sections.incident_report,
      '',
      '---',
      '',
    ]
      .filter(Boolean)
      .join('\n');
  });

  fs.writeFileSync(
    path.join(PUBLIC_DIR, 'llms-full.txt'),
    [...fullBlocks, ...autopsyBlocks].join('\n'),
  );

  // 3. graph.json (an edge whose target is not published is dropped)
  const publishedConceptIds = new Set(concepts.map((c) => c.frontmatter.id));
  const graphJson = {
    generated_at: new Date().toISOString(),
    node_count: concepts.length,
    nodes: concepts.map((c) => ({
      id: c.frontmatter.id,
      title: c.frontmatter.title,
      domain: c.frontmatter.domain,
      maturity_status: c.frontmatter.maturity_status,
      superseded_by: c.frontmatter.superseded_by ?? [],
      summary_tldr: c.frontmatter.summary_tldr,
      last_verified_at: c.frontmatter.last_verified_at,
      url: `${SITE_URL}/concepts/${c.frontmatter.id}/`,
    })),
    edges: concepts.flatMap((c) =>
      c.frontmatter.relations
        .filter((r) => publishedConceptIds.has(r.target_id))
        .map((r) => ({
          source: c.frontmatter.id,
          target: r.target_id,
          type: r.type,
          note: r.note,
        })),
    ),
  };
  fs.writeFileSync(path.join(PUBLIC_DIR, 'graph.json'), JSON.stringify(graphJson, null, 2));

  // 3b. Force-directed map layout (public/map-layout.json)
  writeMapLayoutFile(allConcepts);

  // 4. rss.xml: emit published Deep Dives and Myths (digests are not verified).
  const rssItems = [
    ...deepDives.map(
      (d) =>
        `    <item>\n      <title>${escapeXml(`Deep Dive #${String(d.frontmatter.issue_number).padStart(2, '0')}: ${d.frontmatter.title}`)}</title>\n      <link>${SITE_URL}/deep-dives/${d.frontmatter.id}/</link>\n      <guid>${SITE_URL}/deep-dives/${d.frontmatter.id}/</guid>\n      <description>${escapeXml(d.frontmatter.subtitle)}</description>\n      <pubDate>${new Date(`${d.frontmatter.published_at}T00:00:00Z`).toUTCString()}</pubDate>\n    </item>`
    ),
    ...myths.map(
      (m) =>
        `    <item>\n      <title>${escapeXml(`Myth #${String(m.frontmatter.myth_number).padStart(2, '0')}: ${m.frontmatter.title}`)}</title>\n      <link>${SITE_URL}/myths/${m.frontmatter.id}/</link>\n      <guid>${SITE_URL}/myths/${m.frontmatter.id}/</guid>\n      <description>${escapeXml(`${m.frontmatter.belief} — Verdict: ${verdictLabel(m.verdict)}`)}</description>\n      <pubDate>${new Date(`${m.frontmatter.published_at}T00:00:00Z`).toUTCString()}</pubDate>\n    </item>`
    ),
  ].join('\n');

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>frontend.rocks — Platform &amp; Proof Updates</title>
    <link>${SITE_URL}/platform/</link>
    <description>Verified frontend engineering updates linked to durable concepts in the knowledge graph.</description>
    <language>en</language>
${rssItems}
  </channel>
</rss>
`;
  fs.writeFileSync(path.join(PUBLIC_DIR, 'rss.xml'), rssXml);

  // 5. Markdown twins (public/concepts/[slug].md, public/autopsies/[slug].md, public/vs/[pair].md, public/deep-dives/[id].md, public/myths/[id].md)
  const conceptsMdDir = path.join(PUBLIC_DIR, 'concepts');
  const autopsiesMdDir = path.join(PUBLIC_DIR, 'autopsies');
  const vsMdDir = path.join(PUBLIC_DIR, 'vs');
  const deepDivesMdDir = path.join(PUBLIC_DIR, 'deep-dives');
  const mythsMdDir = path.join(PUBLIC_DIR, 'myths');
  // Wipe the folders so no stale twin of a now-unpublished page survives.
  for (const dir of [conceptsMdDir, autopsiesMdDir, vsMdDir, deepDivesMdDir, mythsMdDir]) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
  }

  for (const c of concepts) {
    const md = buildConceptMarkdownTwin(c, conceptTitles);
    fs.writeFileSync(path.join(conceptsMdDir, `${c.frontmatter.id}.md`), md);
  }
  for (const a of autopsies) {
    const md = buildAutopsyMarkdownTwin(a, conceptTitles);
    fs.writeFileSync(path.join(autopsiesMdDir, `${a.frontmatter.id}.md`), md);
  }
  for (const pair of vsPairs) {
    const md = buildVsMarkdownTwin(pair, conceptTitles);
    fs.writeFileSync(path.join(vsMdDir, `${pair.slug}.md`), md);
  }
  for (const dd of deepDives) {
    const md = buildDeepDiveMarkdownTwin(dd, conceptTitles);
    fs.writeFileSync(path.join(deepDivesMdDir, `${dd.frontmatter.id}.md`), md);
  }
  for (const m of myths) {
    const md = buildMythMarkdownTwin(m, conceptTitles);
    fs.writeFileSync(path.join(mythsMdDir, `${m.frontmatter.id}.md`), md);
  }

  // 6. robots.txt
  fs.writeFileSync(path.join(PUBLIC_DIR, 'robots.txt'), buildRobotsTxt());

  // 7. sitemap.xml with Git-Freshness <lastmod>
  const symptomsLastMod = '2026-11-16';

  const listingEntries: Array<{ entry: SitemapEntry; publishedCount: number | null }> = [
    { entry: { loc: `${SITE_URL}/`, changefreq: 'weekly', priority: '1.0' }, publishedCount: null },
    {
      entry: { loc: `${SITE_URL}/deep-dives/`, changefreq: 'monthly', priority: '0.9' },
      publishedCount: deepDives.length,
    },
    {
      entry: { loc: `${SITE_URL}/myths/`, changefreq: 'weekly', priority: '0.9' },
      publishedCount: myths.length,
    },
    {
      entry: { loc: `${SITE_URL}/autopsies/`, changefreq: 'weekly', priority: '0.9' },
      publishedCount: autopsies.length,
    },
    {
      entry: { loc: `${SITE_URL}/vs/`, changefreq: 'weekly', priority: '0.9' },
      publishedCount: vsPairs.length,
    },
    {
      entry: {
        loc: `${SITE_URL}/symptoms/`,
        lastmod: symptomsLastMod,
        changefreq: 'weekly',
        priority: '0.9',
      },
      publishedCount: symptoms.length,
    },
    {
      entry: { loc: `${SITE_URL}/concepts/`, changefreq: 'weekly', priority: '0.9' },
      publishedCount: concepts.length,
    },
    {
      entry: { loc: `${SITE_URL}/map/`, changefreq: 'weekly', priority: '0.8' },
      publishedCount: concepts.length,
    },
    {
      entry: { loc: `${SITE_URL}/paths/`, changefreq: 'weekly', priority: '0.8' },
      publishedCount: null,
    },
    {
      entry: { loc: `${SITE_URL}/debug/`, changefreq: 'weekly', priority: '0.8' },
      publishedCount: null,
    },
    {
      entry: { loc: `${SITE_URL}/platform/`, changefreq: 'weekly', priority: '0.8' },
      publishedCount: null,
    },
    {
      entry: { loc: `${SITE_URL}/platform/baseline/`, changefreq: 'weekly', priority: '0.8' },
      publishedCount: concepts.length,
    },
    {
      entry: { loc: `${SITE_URL}/for-agents/`, changefreq: 'weekly', priority: '0.8' },
      publishedCount: null,
    },
    {
      entry: { loc: `${SITE_URL}/proof/`, changefreq: 'daily', priority: '0.6' },
      publishedCount: null,
    },
    {
      entry: { loc: `${SITE_URL}/colophon/`, changefreq: 'monthly', priority: '0.4' },
      publishedCount: null,
    },
    {
      entry: { loc: `${SITE_URL}/privacy/`, changefreq: 'monthly', priority: '0.3' },
      publishedCount: null,
    },
  ];

  // 6b. Public proof exports (/data/results.json, /data/claims.json)
  const { publishedClaims } = exportProofData();
  const latestResults = getProofResults();

  const sitemapEntries: SitemapEntry[] = [
    ...listingEntries
      .filter(({ publishedCount }) => publishedCount === null || isListingIndexable(publishedCount))
      .map(({ entry }) => entry),
    ...deepDives.map((d) => ({
      loc: `${SITE_URL}/deep-dives/${d.frontmatter.id}/`,
      lastmod: getGitLastModified(d.filePath, d.frontmatter.published_at),
      changefreq: 'monthly' as const,
      priority: '0.9',
    })),
    ...myths.map((m) => ({
      loc: `${SITE_URL}/myths/${m.frontmatter.id}/`,
      lastmod: getGitLastModified(m.filePath, m.frontmatter.published_at),
      changefreq: 'monthly' as const,
      priority: '0.9',
    })),
    ...concepts.map((c) => ({
      loc: `${SITE_URL}/concepts/${c.frontmatter.id}/`,
      lastmod: getGitLastModified(c.filePath, c.frontmatter.last_verified_at),
      changefreq: 'monthly' as const,
      priority: '0.9',
    })),
    ...autopsies.map((a) => ({
      loc: `${SITE_URL}/autopsies/${a.frontmatter.id}/`,
      lastmod: getGitLastModified(a.filePath, a.frontmatter.last_verified_at),
      changefreq: 'monthly' as const,
      priority: '0.9',
    })),
    ...vsPairs.map((p) => {
      const modA = getGitLastModified(p.primary.filePath, p.primary.frontmatter.last_verified_at);
      const modB = getGitLastModified(
        p.secondary.filePath,
        p.secondary.frontmatter.last_verified_at,
      );
      return {
        loc: `${SITE_URL}/vs/${p.slug}/`,
        lastmod: modA >= modB ? modA : modB,
        changefreq: 'monthly' as const,
        priority: '0.8',
      };
    }),
    ...symptoms.map((s) => ({
      loc: `${SITE_URL}/symptoms/${s.frontmatter.id}/`,
      lastmod: symptomsLastMod,
      changefreq: 'monthly' as const,
      priority: '0.8',
    })),
    ...publishedClaims.map((entry) => {
      const [page, slug] = entry.claim.id.split('/');
      const checkedAt = latestResults.claims[entry.claim.id]?.checkedAt;
      return {
        loc: `${SITE_URL}/claims/${page}/${slug}/`,
        ...(checkedAt ? { lastmod: checkedAt.slice(0, 10) } : {}),
        changefreq: 'monthly' as const,
        priority: '0.3',
      };
    }),
  ];
  fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), buildSitemapXml(sitemapEntries));

  // 7b. IndexNow: the deploy-succeeded Netlify function reads this file (it has no git history).
  const indexNowPending = buildIndexNowPending({
    commit,
    deployedCommit: process.env.DEPLOYED_COMMIT,
    publishedUrls: sitemapEntries.map((entry) => entry.loc),
    git: (args) => execFileSync('git', args, { cwd: SITE_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
  });
  fs.writeFileSync(
    path.join(PUBLIC_DIR, 'indexnow-pending.json'),
    JSON.stringify(indexNowPending, null, 2) + '\n',
  );

  // 8. Static OG Images (1200x630 PNG) in public/og/ — generated for ALL pages (every page keeps
  // an accessible URL and a share image is not a content distribution channel).
  if (!skipOg) {
    const ogRootDir = path.join(PUBLIC_DIR, 'og');
    const ogConceptsDir = path.join(ogRootDir, 'concepts');
    const ogAutopsiesDir = path.join(ogRootDir, 'autopsies');
    const ogSymptomsDir = path.join(ogRootDir, 'symptoms');
    const ogVsDir = path.join(ogRootDir, 'vs');
    const ogMythsDir = path.join(ogRootDir, 'myths');
    fs.mkdirSync(ogConceptsDir, { recursive: true });
    fs.mkdirSync(ogAutopsiesDir, { recursive: true });
    fs.mkdirSync(ogSymptomsDir, { recursive: true });
    fs.mkdirSync(ogVsDir, { recursive: true });
    fs.mkdirSync(ogMythsDir, { recursive: true });

    const defaultPng = await renderDefaultOgPng();
    fs.writeFileSync(path.join(ogRootDir, 'default.png'), defaultPng);

    for (const c of allConcepts) {
      const png = await renderConceptOgPng(c);
      fs.writeFileSync(path.join(ogConceptsDir, `${c.frontmatter.id}.png`), png);
    }
    for (const a of allAutopsies) {
      const png = await renderAutopsyOgPng(a, conceptTitles);
      fs.writeFileSync(path.join(ogAutopsiesDir, `${a.frontmatter.id}.png`), png);
      const coverPng = await renderAutopsyCoverPng(a, conceptTitles);
      fs.writeFileSync(path.join(ogAutopsiesDir, `${a.frontmatter.id}-cover.png`), coverPng);
    }
    for (const s of allSymptoms) {
      const png = await renderSymptomOgPng(s);
      fs.writeFileSync(path.join(ogSymptomsDir, `${s.frontmatter.id}.png`), png);
    }
    for (const pair of allVsPairs) {
      const png = await renderVsOgPng(pair);
      fs.writeFileSync(path.join(ogVsDir, `${pair.slug}.png`), png);
    }
    for (const m of allMyths) {
      const png = await renderMythOgPng(m);
      fs.writeFileSync(path.join(ogMythsDir, `${m.frontmatter.id}.png`), png);
    }
  }

  // 9. Static Search Index (public/search-index.json)
  const searchIndex = buildSearchIndex({
    includeStaticPages: true,
    conceptsInput: concepts,
    autopsiesInput: autopsies,
    symptomsInput: symptoms,
    vsPairsInput: vsPairs,
    mythsInput: myths,
  });
  fs.writeFileSync(path.join(PUBLIC_DIR, 'search-index.json'), JSON.stringify(searchIndex));

  // 10. Public Audit Rules Catalog (public/audit-rules.json & packages/public-skill/references/audit-catalog.md)
  const auditCatalog = buildAuditRulesCatalog({
    concepts,
    autopsies,
    symptoms,
    onMissingReference: 'skip',
  });
  fs.writeFileSync(
    path.join(PUBLIC_DIR, 'audit-rules.json'),
    JSON.stringify(auditCatalog, null, 2),
  );
  fs.mkdirSync(PUBLIC_SKILL_REFS_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(PUBLIC_SKILL_REFS_DIR, 'audit-catalog.md'),
    renderAuditCatalogMarkdown(auditCatalog),
  );

  // 11. Netlify _redirects (from content/redirects/*.json)
  const redirectsResult = generateRedirectsFile();

  const twinCount = concepts.length + autopsies.length + vsPairs.length;
  const ogCount = skipOg
    ? 0
    : allConcepts.length + allAutopsies.length * 2 + allVsPairs.length;
  console.log(
    `✅ Generated exports (published ${concepts.length + autopsies.length + symptoms.length + vsPairs.length} / total ${allConcepts.length + allAutopsies.length + allSymptoms.length + allVsPairs.length}): llms.txt, llms-full.txt, graph.json (${concepts.length} nodes), audit-rules.json (${auditCatalog.rule_count} rules), packages/public-skill/references/audit-catalog.md, rss.xml (0 items), search-index.json (${searchIndex.length} items), ${twinCount} .md twins, robots.txt, sitemap.xml (${sitemapEntries.length} URLs), _redirects (${redirectsResult.ruleCount} rules), ${skipOg ? 'OG PNGs skipped' : `and ${ogCount} OG PNGs`}.`,
  );
}

main().catch((err) => {
  console.error('Failed to generate exports:', err);
  process.exit(1);
});
