import React from 'react';
import type { Metadata } from 'next';
import { Card } from '@/components/ui/Card/Card';
import { MetaBlock, type MetaBlockRow } from '@/components/ui/MetaBlock/MetaBlock';
import { SymptomsIndexFilter } from '@/components/symptoms/SymptomsIndexFilter';
import '@/components/symptoms/SymptomsIndex.css';
import { isListingIndexable, publishedSymptoms } from '@/lib/publication';
import { SITE_URL } from '@/lib/seo-schema';
import { getAllSymptoms, primarySignatureText } from '@/lib/symptoms/loader';

const baseMetadata: Metadata = {
  title: 'Production Symptoms & DevTools Signatures | frontend.rocks',
  description:
    'Diagnose real frontend production bugs from DevTools warnings, Web Vitals regressions, and runtime symptoms down to their browser root cause.',
  alternates: {
    canonical: `${SITE_URL}/symptoms/`,
  },
  openGraph: {
    title: 'Production Symptoms & DevTools Signatures | frontend.rocks',
    description:
      'Diagnose real frontend production bugs from DevTools warnings, Web Vitals regressions, and runtime symptoms down to their browser root cause.',
    url: `${SITE_URL}/symptoms/`,
    type: 'website',
  },
};

export function generateMetadata(): Metadata {
  return {
    ...baseMetadata,
    robots: { index: isListingIndexable(publishedSymptoms(getAllSymptoms()).length), follow: true },
  };
}

export default function SymptomsIndexPage() {
  const symptoms = getAllSymptoms();
  const listId = 'symptoms-index-list';

  return (
    <div className="symptoms-page">
      <header className="symptoms-header">
        <div className="caps">Diagnostic Index · {symptoms.length} Production Symptoms</div>
        <h1 className="symptoms-title">Production Symptoms &amp; DevTools Signatures</h1>
        <p className="symptoms-intro">
          Start from the error message, layout glitch, or Web Vitals regression you observe in
          production and trace the causal chain of browser mechanisms behind it.
        </p>
      </header>

      <SymptomsIndexFilter totalCount={symptoms.length} listId={listId} />

      <ol id={listId} className="symptoms-list" role="list">
        {symptoms.map((loaded) => {
          const symptom = loaded.frontmatter;
          const sig = primarySignatureText(symptom);
          const searchAttr = `${symptom.id} ${symptom.title} ${symptom.summary} ${sig} ${symptom.keywords.join(' ')}`.toLowerCase();

          const metaRows: MetaBlockRow[] = [
            {
              key: 'concepts',
              value: `${symptom.concept_ids.length} ${symptom.concept_ids.length === 1 ? 'concept' : 'concepts'}`,
            },
          ];
          if (symptom.autopsy_ids.length > 0) {
            metaRows.push({
              key: 'autopsies',
              value: `${symptom.autopsy_ids.length} ${symptom.autopsy_ids.length === 1 ? 'autopsy' : 'autopsies'}`,
            });
          }
          if (sig) {
            metaRows.push({
              key: 'signature',
              value: <code className="symptom-signature-code">{sig}</code>,
            });
          }

          return (
            <li key={symptom.id} data-search={searchAttr}>
              <Card
                href={`/symptoms/${symptom.id}/`}
                title={symptom.title}
                titleAs="h2"
                description={symptom.summary}
                meta={<MetaBlock rows={metaRows} compact />}
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
