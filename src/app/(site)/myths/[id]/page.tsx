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
import { Experiment } from '@/components/experiments/Experiment';
import { buildClaimsBySlug } from '@/components/proof/mdx-components';
import { ProofChip } from '@/components/proof/ProofChip';
import { ProofDegradedBanner } from '@/components/proof/ProofDegradedBanner';
import { getAllConcepts, getAllMyths, getMythById } from '@/lib/content-loader';
import { rehypeClaimParagraphs } from '@/lib/mdx/rehype-claim-paragraphs';
import { engineVerdictLabel, verdictLabel } from '@/lib/myths/verdict';
import { getClaimsByIdMap } from '@/lib/pages/claims-index';
import { buildBrowserProofPayload } from '@/lib/proof/browser-proof-payload';
import { getClaimsForPage } from '@/lib/proof/claims-loader';
import { summarizePageProof, type ClaimProofRow } from '@/lib/proof/page-proof';
import { isPublished, publishedMyths, robotsForStatus } from '@/lib/publication';
import { SITE_URL } from '@/lib/seo-exports';
import { PLACEHOLDER_PARAM, withPlaceholder } from '@/lib/static-params';
import '@/components/myths/myths.css';

export function generateStaticParams() {
  const ids = publishedMyths(getAllMyths()).map((m) => m.frontmatter.id);
  return withPlaceholder('id', ids);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (id === PLACEHOLDER_PARAM) {
    return { title: 'Myths | frontend.rocks', robots: { index: false, follow: false } };
  }
  const myth = getMythById(id);
  if (!myth) return {};
  const fm = myth.frontmatter;
  const canonicalUrl = `${SITE_URL}/myths/${fm.id}/`;
  const ogImage = `${SITE_URL}/og/myths/${fm.id}.png`;
  return {
    title: `${fm.title} — Myth #${String(fm.myth_number).padStart(2, '0')} | frontend.rocks`,
    description: `${fm.belief} Verdict: ${verdictLabel(myth.verdict)}.`,
    robots: robotsForStatus(fm.proof_status, fm.id),
    alternates: {
      canonical: canonicalUrl,
      ...(isPublished(fm.proof_status, fm.id)
        ? { types: { 'text/markdown': `${SITE_URL}/myths/${fm.id}.md` } }
        : {}),
    },
    openGraph: {
      title: fm.title,
      description: `${fm.belief} Verdict: ${verdictLabel(myth.verdict)}.`,
      url: canonicalUrl,
      images: [{ url: ogImage, width: 1200, height: 630, alt: fm.title }],
    },
  };
}

const ENGINE_ROWS: ReadonlyArray<{ key: 'chromium' | 'firefox' | 'webkit'; label: string }> = [
  { key: 'chromium', label: 'Chromium' },
  { key: 'firefox', label: 'Firefox' },
  { key: 'webkit', label: 'WebKit' },
];

export default async function MythDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (id === PLACEHOLDER_PARAM) {
    return <main aria-hidden="true" />;
  }

  const myth = getMythById(id);
  if (!myth) notFound();

  const fm = myth.frontmatter;
  const proof = summarizePageProof(fm.id, fm.proof_status);
  const showProof = proof !== null && proof.effectiveStatus !== 'unverified';
  const claimsFile = getClaimsForPage(fm.id);
  const claimsById = getClaimsByIdMap();

  const rowsBySlug = new Map<string, ClaimProofRow>();
  for (const row of proof?.rows ?? []) {
    rowsBySlug.set(row.slug, row);
    rowsBySlug.set(row.claimId, row);
  }

  const articleCtx: ArticleMdxContext = {
    pageId: fm.id,
    rowsBySlug,
    counter: { marker: 0, sidenote: 0, sidenotesInSection: 0 },
  };

  const proofCtx = {
    pageId: fm.id,
    claimsBySlug: buildClaimsBySlug(claimsFile?.claims ?? []),
    claimsById,
    pageKind: 'myth' as const,
    pieceColor: fm.piece_color,
  };

  const mdxComponents = createArticleMdxComponents(articleCtx, proofCtx);
  const mdxOptions = {
    mdxOptions: {
      remarkPlugins: [remarkGfm],
      rehypePlugins: [rehypeClaimParagraphs],
    },
  };

  // Unique experiments referenced by the myth's tests, in declaration order.
  const claimsBySlug = new Map(
    (claimsFile?.claims ?? []).map((c) => {
      const slash = c.id.indexOf('/');
      return [slash >= 0 ? c.id.slice(slash + 1) : c.id, c] as const;
    })
  );
  const experimentIds: string[] = [];
  for (const t of fm.tests) {
    const claim = claimsBySlug.get(t.claimSlug);
    if (claim && claim.proof.kind === 'experiment' && !experimentIds.includes(claim.proof.experimentId)) {
      experimentIds.push(claim.proof.experimentId);
    }
  }

  const conceptTitles = new Map(
    getAllConcepts().map((c) => [c.frontmatter.id, c.frontmatter.title])
  );

  return (
    <div className="myth-layout">
      <ArticleLayout
        piece={{ color: fm.piece_color }}
        testId="myth-article"
        header={
          <div className="myth-hero">
            <div className="myth-hero-top">
              <span className="mono">Myth #{String(fm.myth_number).padStart(2, '0')}</span>
              <span
                className={`myth-verdict-badge myth-verdict-badge--${myth.verdict}`}
                data-testid="myth-verdict"
              >
                {verdictLabel(myth.verdict)}
              </span>
            </div>
            <h1 className="myth-hero-title">{fm.title}</h1>
            <p className="myth-hero-belief">&ldquo;{fm.belief}&rdquo;</p>
            <div className="myth-hero-meta mono">
              <span>Published {fm.published_at}</span>
              {proof ? <ProofChip summary={proof} /> : null}
            </div>
          </div>
        }
        afterContent={
          <>
            <section className="myth-section" aria-labelledby="myth-related-concepts-heading">
              <h2 id="myth-related-concepts-heading" className="myth-section-heading">
                Related concepts
              </h2>
              <ul className="myth-related-concepts">
                {fm.concept_ids.map((cid) => (
                  <li key={cid}>
                    <a href={`/concepts/${cid}/`}>{conceptTitles.get(cid) ?? cid}</a>
                  </li>
                ))}
              </ul>
            </section>
            {showProof && proof ? (
              <ArticleProofDetails
                summary={proof}
                browserProof={buildBrowserProofPayload(fm.id)}
              />
            ) : null}
          </>
        }
      >
        {proof && proof.effectiveStatus === 'degraded' ? (
          <ProofDegradedBanner summary={proof} />
        ) : null}

        <section className="myth-section" aria-labelledby="myth-sources-heading">
          <h2 id="myth-sources-heading" className="myth-section-heading">
            Where this circulates
          </h2>
          <div className="myth-sources-list">
            {fm.sources.map((src) => {
              const check = myth.sourceChecks[src.apiRef] ?? null;
              const isMissing = check?.status === 'missing';
              const isStackExchange = src.via === 'stackexchange-api';
              return (
                <article
                  key={src.apiRef}
                  className={`myth-source-card${isMissing ? ' myth-source-card--missing' : ''}`}
                  data-source-status={check?.status ?? 'unchecked'}
                >
                  <div className="myth-source-header mono">
                    <span>{src.site}</span>
                    <span>
                      {check
                        ? `Checked ${check.checkedAt.slice(0, 10)}`
                        : 'not yet checked'}
                    </span>
                  </div>
                  <h3 className="myth-source-title">{src.pageTitle}</h3>
                  {isStackExchange ? (
                    <p className="myth-source-link-only">
                      An answer on Stack Overflow asserts this.
                    </p>
                  ) : src.quote ? (
                    <blockquote className="myth-source-quote">&ldquo;{src.quote}&rdquo;</blockquote>
                  ) : null}
                  {isMissing && check ? (
                    <p className="myth-source-missing-note">
                      No longer found at the source (checked {check.checkedAt.slice(0, 10)})
                    </p>
                  ) : null}
                  <div className="myth-source-footer mono">
                    <a href={src.url} target="_blank" rel="noopener noreferrer">
                      View source
                    </a>
                    <span>
                      Verified {src.verifiedAt.slice(0, 10)}
                      {src.license ? ` · ${src.license}` : ''}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="myth-section" aria-labelledby="myth-engines-heading">
          <h2 id="myth-engines-heading" className="myth-section-heading">
            What the engines do
          </h2>
          {experimentIds.map((expId) => (
            <Experiment key={expId} id={expId} ctx={proofCtx} />
          ))}
          <table className="myth-engines-table" data-testid="myth-engines-table">
            <thead>
              <tr>
                <th>Engine</th>
                <th>Verdict</th>
              </tr>
            </thead>
            <tbody>
              {ENGINE_ROWS.map((row) => (
                <tr key={row.key}>
                  <td>{row.label}</td>
                  <td>{engineVerdictLabel(myth.verdictByEngine[row.key])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <MDXRemote source={myth.body} components={mdxComponents} options={mdxOptions} />
      </ArticleLayout>
    </div>
  );
}
