import React from 'react';
import type { Metadata } from 'next';
import {
  AutopsyIndexClient,
  type AutopsyIndexItem,
} from '@/components/autopsies/AutopsyIndexClient';
import { getAllAutopsies, getAllConcepts } from '@/lib/content-loader';
import { getSnapshotsForExperiment } from '@/lib/design/schematics-loader';
import { isListingIndexable, publishedAutopsies } from '@/lib/publication';
import { UI_STRINGS } from '@/lib/ui-strings';

const baseMetadata: Metadata = {
  title: 'Architecture Autopsies | frontend.rocks',
  description: UI_STRINGS.autopsies.subtitle,
  alternates: {
    canonical: 'https://frontend.rocks/autopsies/',
  },
  openGraph: {
    title: 'Architecture Autopsies | frontend.rocks',
    description: UI_STRINGS.autopsies.subtitle,
    url: 'https://frontend.rocks/autopsies/',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Architecture Autopsies | frontend.rocks',
    description: UI_STRINGS.autopsies.subtitle,
  },
};

export function generateMetadata(): Metadata {
  return {
    ...baseMetadata,
    robots: { index: isListingIndexable(publishedAutopsies(getAllAutopsies()).length), follow: true },
  };
}

export default function AutopsiesPage() {
  const autopsies = getAllAutopsies();
  const concepts = getAllConcepts();
  const conceptTitles = new Map(concepts.map((c) => [c.frontmatter.id, c.frontmatter.title]));

  const items: AutopsyIndexItem[] = autopsies.map((a) => {
    const expId = a.frontmatter.lab_id ?? a.frontmatter.id;
    return {
      id: a.frontmatter.id,
      caseNumber: a.frontmatter.case_number,
      title: a.frontmatter.title,
      symptom: a.frontmatter.symptom,
      failureMode: a.frontmatter.failure_mode,
      readingTimeMin: a.frontmatter.reading_time_min,
      pieceColor: a.frontmatter.piece_color,
      schematic: getSnapshotsForExperiment(expId)[0] ?? null,
      concepts: [...a.frontmatter.traversed_concepts]
        .sort((x, y) => x.step_order - y.step_order)
        .map((tc) => ({
          id: tc.concept_id,
          title: conceptTitles.get(tc.concept_id) ?? tc.concept_id,
        })),
    };
  });

  return (
    <div className="autopsies-page">
      <header className="autopsies-header">
        <div className="autopsies-eyebrow caps">{UI_STRINGS.autopsies.eyebrow}</div>
        <h1 className="autopsies-title">{UI_STRINGS.autopsies.title}</h1>
        <p className="autopsies-subtitle">{UI_STRINGS.autopsies.subtitle}</p>
      </header>

      <AutopsyIndexClient autopsies={items} />
    </div>
  );
}
