import React from 'react';
import type { Metadata } from 'next';
import { Card } from '@/components/ui/Card/Card';
import { DomainLabel } from '@/components/ui/DomainLabel/DomainLabel';
import { MetaBlock, type MetaBlockRow } from '@/components/ui/MetaBlock/MetaBlock';
import { Schematic } from '@/components/ui/Schematic/Schematic';
import { ConceptCatalogFilters } from '@/components/concepts/ConceptCatalogFilters';
import '@/components/concepts/ConceptCatalog.css';
import { getAllConcepts } from '@/lib/content-loader';
import { getSnapshotsForExperiment } from '@/lib/design/schematics-loader';
import { isListingIndexable, publishedConcepts } from '@/lib/publication';
import { DOMAIN_VALUES, type MaturityStatus } from '@/lib/schemas';
import { SITE_URL } from '@/lib/seo-schema';
import { formatMaturityLabel } from '@/lib/ui-strings';

const baseMetadata: Metadata = {
  title: 'Concepts | frontend.rocks',
  description: 'Every browser mechanism and web platform primitive, sorted by domain and filterable by Baseline status.',
  alternates: {
    canonical: `${SITE_URL}/concepts/`,
  },
};

export function generateMetadata(): Metadata {
  return {
    ...baseMetadata,
    robots: { index: isListingIndexable(publishedConcepts(getAllConcepts()).length), follow: true },
  };
}

function toBaselineKey(status: MaturityStatus | null): string {
  if (status === 'baseline-widely') return 'widely';
  if (status === 'baseline-newly') return 'newly';
  if (status === 'interop-experimental') return 'limited';
  return 'other';
}

export default function ConceptsCatalogPage() {
  const allConcepts = getAllConcepts();
  const proven = allConcepts.filter((c) => c.frontmatter.proof_status === 'proven');
  const displayConcepts = proven.length > 0 ? proven : allConcepts;

  const domainOrder = new Map(DOMAIN_VALUES.map((d, i) => [d, i]));
  const sorted = displayConcepts.slice().sort((a, b) => {
    const da = domainOrder.get(a.frontmatter.domain) ?? 99;
    const db = domainOrder.get(b.frontmatter.domain) ?? 99;
    if (da !== db) return da - db;
    return a.frontmatter.title.localeCompare(b.frontmatter.title);
  });

  const listId = 'concepts-catalog-list';

  return (
    <div className="catalog-page">
      <header className="catalog-header">
        <h1 className="catalog-title">Concepts</h1>
        <p className="catalog-intro">
          {sorted.length} browser mechanisms and platform primitives, organized by domain.
        </p>
      </header>

      <ConceptCatalogFilters totalCount={sorted.length} listId={listId} />

      <ol id={listId} className="catalog" role="list">
        {sorted.map((concept) => {
          const fm = concept.frontmatter;
          const keywords = (fm.keywords ?? []).join(' ');
          const searchAttr = `${fm.title} ${fm.id} ${keywords}`.toLowerCase();
          const baseline = toBaselineKey(fm.maturity_status);
          const claimCount = concept.claims?.claims.length ?? 0;

          const metaRows: MetaBlockRow[] = [];
          if (fm.maturity_status) {
            metaRows.push({ key: 'support', value: formatMaturityLabel(fm.maturity_status) });
          }
          if (claimCount > 0) {
            metaRows.push({
              key: 'claims',
              value: `${claimCount} ${claimCount === 1 ? 'claim' : 'claims'}`,
            });
          }

          const expId = fm.lab_id ?? fm.id;
          const snapshot = getSnapshotsForExperiment(expId)[0] ?? null;

          return (
            <li
              key={fm.id}
              data-domain={fm.domain}
              data-baseline={baseline}
              data-title={searchAttr}
            >
              <Card
                href={`/concepts/${fm.id}/`}
                eyebrow={<DomainLabel domain={fm.domain} />}
                title={fm.title}
                titleAs="h2"
                titleViewTransitionName={`concept-${fm.id}`}
                description={fm.summary_tldr}
                meta={metaRows.length > 0 ? <MetaBlock rows={metaRows} compact /> : undefined}
                media={
                  snapshot ? (
                    <Schematic snapshot={snapshot} width={320} label={snapshot.caption} bare />
                  ) : undefined
                }
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
