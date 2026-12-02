import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MDXRemote } from 'next-mdx-remote/rsc';
import remarkGfm from 'remark-gfm';
import { ArticleLayout } from '@/components/article/ArticleLayout';
import { ArticleProofDetails } from '@/components/article/ArticleAfterBlocks';
import {
  createArticleMdxComponents,
  type ArticleMdxContext,
} from '@/components/article/mdx-components';
import { DeepDiveFigureServer } from '@/components/deep-dives/DeepDiveFigureServer';
import { PrintProofReceipt } from '@/components/deep-dives/PrintProofReceipt';
import { SaveAsPdfButton } from '@/components/deep-dives/SaveAsPdfButton';
import { Step } from '@/components/deep-dives/Step';
import { buildClaimsBySlug } from '@/components/proof/mdx-components';
import { ProofChip } from '@/components/proof/ProofChip';
import { ProofDegradedBanner } from '@/components/proof/ProofDegradedBanner';
import { Schematic } from '@/components/ui/Schematic/Schematic';
import { getAllDeepDives, getDeepDiveById } from '@/lib/content-loader';
import { extractDeepDiveAstStats } from '@/lib/deep-dives/thresholds';
import { getSnapshotsForExperiment } from '@/lib/design/schematics-loader';
import { rehypeClaimParagraphs } from '@/lib/mdx/rehype-claim-paragraphs';
import { getClaimsByIdMap } from '@/lib/pages/claims-index';
import { buildBrowserProofPayload } from '@/lib/proof/browser-proof-payload';
import { getClaimsForPage } from '@/lib/proof/claims-loader';
import { ENGINE_ORDER } from '@/lib/proof/engine-labels';
import { summarizePageProof, type ClaimProofRow } from '@/lib/proof/page-proof';
import { getProofResults } from '@/lib/proof/results-loader';
import { externalHrefFor } from '@/lib/proof/spec-links';
import { isPublished, publishedDeepDives, robotsForStatus } from '@/lib/publication';
import { SITE_URL } from '@/lib/seo-exports';
import { PLACEHOLDER_PARAM, withPlaceholder } from '@/lib/static-params';
import '@/components/deep-dives/deep-dives.css';
import '@/components/deep-dives/deep-dive-print.css';

export function generateStaticParams() {
  const ids = publishedDeepDives(getAllDeepDives()).map((d) => d.frontmatter.id);
  return withPlaceholder('id', ids);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (id === PLACEHOLDER_PARAM) {
    return { title: 'Deep Dives | frontend.rocks', robots: { index: false, follow: false } };
  }
  const dd = getDeepDiveById(id);
  if (!dd) return {};
  const fm = dd.frontmatter;
  const canonicalUrl = `${SITE_URL}/deep-dives/${fm.id}/`;
  return {
    title: `${fm.title} — Deep Dive #${String(fm.issue_number).padStart(2, '0')} | frontend.rocks`,
    description: fm.subtitle,
    robots: robotsForStatus(fm.proof_status, fm.id),
    alternates: {
      canonical: canonicalUrl,
      ...(isPublished(fm.proof_status, fm.id)
        ? { types: { 'text/markdown': `${SITE_URL}/deep-dives/${fm.id}.md` } }
        : {}),
    },
  };
}

function buildRowsByRef(
  pageId: string,
  localRows: ClaimProofRow[],
  foreignClaimIds: string[],
  claimsById: ReturnType<typeof getClaimsByIdMap>
): Map<string, ClaimProofRow> {
  const map = new Map<string, ClaimProofRow>();
  for (const row of localRows) {
    map.set(row.slug, row);
    map.set(row.claimId, row);
  }
  const results = getProofResults();
  for (const cid of foreignClaimIds) {
    if (map.has(cid)) continue;
    const claim = claimsById.get(cid);
    if (!claim) continue;
    const [targetPage, slug] = cid.split('/');
    const r = results.claims[cid] ?? null;
    const engines: ClaimProofRow['engines'] = {};
    if (claim.proof.kind === 'experiment') {
      const scope = claim.scope?.engines ?? ENGINE_ORDER;
      for (const e of ENGINE_ORDER) {
        engines[e] = !scope.includes(e) ? 'not-run' : (r?.engines?.[e] ?? 'missing');
      }
    }
    map.set(cid, {
      claimId: cid,
      slug,
      type: claim.type,
      statement: claim.statement,
      status: r?.status ?? 'pending',
      engines,
      proofKind: claim.proof.kind,
      proofHref: `/claims/${targetPage}/${slug}/`,
      externalHref: externalHrefFor(claim),
      checkedAt: r?.checkedAt ?? null,
    });
  }
  void pageId;
  return map;
}

export default async function DeepDiveDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (id === PLACEHOLDER_PARAM) {
    return <main aria-hidden="true" />;
  }

  const dd = getDeepDiveById(id);
  if (!dd) notFound();

  const fm = dd.frontmatter;
  const stats = extractDeepDiveAstStats(fm.id, dd.body);
  const firstExp = stats.figures[0]?.experiment ?? null;
  const heroSchematic = firstExp ? getSnapshotsForExperiment(firstExp)[0] ?? null : null;

  const proof = summarizePageProof(fm.id, fm.proof_status);
  const showProof = proof !== null && proof.effectiveStatus !== 'unverified';
  const claimsById = getClaimsByIdMap();
  const foreignClaimIds = stats.distinctClaimIds.filter((c) => !c.startsWith(`${fm.id}/`));
  const rowsBySlug = buildRowsByRef(fm.id, proof?.rows ?? [], foreignClaimIds, claimsById);

  const articleCtx: ArticleMdxContext = {
    pageId: fm.id,
    rowsBySlug,
    counter: { marker: 0, sidenote: 0, sidenotesInSection: 0 },
  };

  const proofCtx = {
    pageId: fm.id,
    claimsBySlug: buildClaimsBySlug(getClaimsForPage(fm.id)?.claims ?? []),
    claimsById,
    pageKind: 'deep-dive' as const,
    pieceColor: fm.piece_color,
  };

  const figureIndexByKey = new Map(
    stats.figures.map((fig, idx) => [`${fig.experiment ?? ''}::${fig.question ?? ''}`, idx + 1])
  );
  const mdxComponents = createArticleMdxComponents(articleCtx, proofCtx, {
    extraComponents: {
      Figure: (props: {
        experiment: string;
        question: string;
        children: React.ReactNode;
      }) => {
        const figureNumber =
          figureIndexByKey.get(`${props.experiment}::${props.question}`) ?? 1;
        return (
          <DeepDiveFigureServer
            experiment={props.experiment}
            question={props.question}
            figureNumber={figureNumber}
            ctx={proofCtx}
          >
            {props.children}
          </DeepDiveFigureServer>
        );
      },
      Step,
    },
  });

  const mdxOptions = {
    mdxOptions: {
      remarkPlugins: [remarkGfm],
      rehypePlugins: [rehypeClaimParagraphs],
    },
  };

  const latestResults = getProofResults();

  return (
    <div className="deep-dive-layout">
      <ArticleLayout
        piece={{ color: fm.piece_color }}
        testId="deep-dive-article"
        header={
          <div className="deep-dive-hero">
            <div className="deep-dive-hero-plate">
              {heroSchematic ? <Schematic snapshot={heroSchematic} label={fm.title} /> : null}
            </div>
            <div className="deep-dive-hero-cartouche">
              <span className="deep-dive-issue-tag mono">
                Deep Dive #{String(fm.issue_number).padStart(2, '0')}
              </span>
              <h1 className="deep-dive-hero-title">{fm.title}</h1>
              <p className="deep-dive-hero-subtitle">{fm.subtitle}</p>
              <div className="deep-dive-hero-meta mono">
                <span>{fm.reading_time_min} min read</span>
                <span>{fm.figure_count} figures</span>
                <span>Published {fm.published_at}</span>
                {proof ? <ProofChip summary={proof} /> : null}
              </div>
              <SaveAsPdfButton />
            </div>
          </div>
        }
        afterContent={
          <>
            {showProof && proof ? (
              <ArticleProofDetails
                summary={proof}
                browserProof={buildBrowserProofPayload(fm.id)}
              />
            ) : null}
            <PrintProofReceipt
              pageId={fm.id}
              claimCount={stats.distinctClaimIds.length}
              engines={latestResults.engines ?? {}}
              lastRunAt={latestResults.generatedAt || null}
            />
          </>
        }
      >
        {proof && proof.effectiveStatus === 'degraded' ? (
          <ProofDegradedBanner summary={proof} />
        ) : null}
        <MDXRemote source={dd.body} components={mdxComponents} options={mdxOptions} />
      </ArticleLayout>
    </div>
  );
}
