import React from 'react';
import type { Metadata } from 'next';
import { MythFilterGrid, type MythTileItem } from '@/components/myths/MythFilterGrid';
import { getAllMyths } from '@/lib/content-loader';
import { isListingIndexable, publishedMyths } from '@/lib/publication';
import '@/components/myths/myths.css';

const baseMetadata: Metadata = {
  title: 'Myths | frontend.rocks',
  description:
    'Common frontend beliefs tested directly in Chromium, Firefox, and WebKit with verifiable browser experiments.',
  alternates: {
    canonical: 'https://frontend.rocks/myths/',
  },
};

export function generateMetadata(): Metadata {
  const count = publishedMyths(getAllMyths()).length;
  return {
    ...baseMetadata,
    robots: { index: isListingIndexable(count), follow: true },
  };
}

export default function MythsPage() {
  const myths = [...publishedMyths(getAllMyths())].sort(
    (a, b) => b.frontmatter.myth_number - a.frontmatter.myth_number
  );

  const tiles: MythTileItem[] = myths.map((m) => ({
    id: m.frontmatter.id,
    mythNumber: m.frontmatter.myth_number,
    pieceColor: m.frontmatter.piece_color,
    title: m.frontmatter.title,
    belief: m.frontmatter.belief,
    verdict: m.verdict,
    verdictByEngine: m.verdictByEngine,
  }));

  return (
    <div className="myths-page">
      <header className="myths-header">
        <div className="caps">Myths</div>
        <h1 className="myths-title">Frontend beliefs, tested in three engines</h1>
        <p className="myths-subtitle">
          Circulating claims checked against live browser experiments in Chromium, Firefox, and WebKit.
        </p>
      </header>

      {tiles.length === 0 ? (
        <p className="myths-empty">No myths published yet.</p>
      ) : (
        <MythFilterGrid items={tiles} />
      )}
    </div>
  );
}
