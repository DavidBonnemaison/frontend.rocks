import React from 'react';
import type { Metadata } from 'next';
import { ProofChip } from '@/components/proof/ProofChip';
import { Schematic } from '@/components/ui/Schematic/Schematic';
import { getAllDeepDives } from '@/lib/content-loader';
import { pieceAttrs } from '@/lib/design/piece-colors';
import { getSnapshotsForExperiment } from '@/lib/design/schematics-loader';
import { extractDeepDiveAstStats } from '@/lib/deep-dives/thresholds';
import { summarizePageProof } from '@/lib/proof/page-proof';
import { isListingIndexable, publishedDeepDives } from '@/lib/publication';
import '@/components/deep-dives/deep-dives.css';

const baseMetadata: Metadata = {
  title: 'Deep Dives | frontend.rocks',
  description:
    'Long-form, figure-driven explorations of browser mechanics, built from simple cases to production edge cases and backed by live experiments.',
  alternates: {
    canonical: 'https://frontend.rocks/deep-dives/',
  },
};

export function generateMetadata(): Metadata {
  const count = publishedDeepDives(getAllDeepDives()).length;
  return {
    ...baseMetadata,
    robots: { index: isListingIndexable(count), follow: true },
  };
}

export default function DeepDivesPage() {
  const deepDives = [...publishedDeepDives(getAllDeepDives())].sort(
    (a, b) => b.frontmatter.issue_number - a.frontmatter.issue_number
  );

  return (
    <div className="deep-dives-page">
      <header className="deep-dives-header">
        <div className="caps">Deep Dives</div>
        <h1 className="deep-dives-title">Long-form mechanical essays</h1>
        <p className="deep-dives-subtitle">
          Step-by-step investigations driven by interactive figures and verified browser experiments.
        </p>
      </header>

      {deepDives.length === 0 ? (
        <p className="deep-dives-empty">The first deep dive is on its way.</p>
      ) : (
        <div className="deep-dives-grid">
          {deepDives.map((dd) => {
            const fm = dd.frontmatter;
            const stats = extractDeepDiveAstStats(fm.id, dd.body);
            const firstExp = stats.figures[0]?.experiment ?? null;
            const schematic = firstExp ? getSnapshotsForExperiment(firstExp)[0] ?? null : null;
            const proof = summarizePageProof(fm.id, fm.proof_status);

            return (
              <a
                key={fm.id}
                href={`/deep-dives/${fm.id}/`}
                className="deep-dive-tile"
                {...pieceAttrs(fm.piece_color)}
              >
                <div className="deep-dive-tile-plate">
                  {schematic ? <Schematic snapshot={schematic} label={fm.title} /> : null}
                </div>
                <div className="deep-dive-tile-body">
                  <span className="deep-dive-tile-issue mono">
                    #{String(fm.issue_number).padStart(2, '0')}
                  </span>
                  <h2 className="deep-dive-tile-title">{fm.title}</h2>
                  <p className="deep-dive-tile-subtitle">{fm.subtitle}</p>
                  <div className="deep-dive-tile-meta mono">
                    <span>{fm.reading_time_min} min read</span>
                    <span>{fm.figure_count} figures</span>
                    {proof ? <ProofChip summary={proof} /> : null}
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
