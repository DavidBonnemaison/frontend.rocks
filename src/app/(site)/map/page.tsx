import React from 'react';
import type { Metadata } from 'next';
import { ConceptMap } from '@/components/map/ConceptMap';
import { getAllConcepts } from '@/lib/content-loader';
import type { MapConceptMeta } from '@/lib/map-layout-types';
import { getProofResults } from '@/lib/proof/results-loader';
import { isListingIndexable, publishedConcepts } from '@/lib/publication';
import { SITE_URL } from '@/lib/seo-schema';

const baseMetadata: Metadata = {
  title: 'Concept Map | frontend.rocks',
  description: 'Interactive force-directed map of how browser internals concepts connect across 11 domains.',
  alternates: {
    canonical: `${SITE_URL}/map/`,
  },
};

export function generateMetadata(): Metadata {
  return {
    ...baseMetadata,
    robots: { index: isListingIndexable(publishedConcepts(getAllConcepts()).length), follow: true },
  };
}

export default function MapPage() {
  const concepts = getAllConcepts();
  const conceptMeta: Record<string, MapConceptMeta> = {};
  for (const c of concepts) {
    conceptMeta[c.frontmatter.id] = {
      id: c.frontmatter.id,
      tldr: c.frontmatter.summary_tldr,
      claimCount: c.claims?.claims.length ?? 0,
    };
  }

  const results = getProofResults();
  const lastRunLabel = results.generatedAt ? results.generatedAt.slice(0, 10) : null;

  return (
    <div>
      <h1 className="visually-hidden">Concept Map</h1>
      <ConceptMap conceptMeta={conceptMeta} lastRunLabel={lastRunLabel} />
    </div>
  );
}
