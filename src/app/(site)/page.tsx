import React from 'react';
import type { Metadata } from 'next';
import { HomeChangelog } from '@/components/home/HomeChangelog';
import { HomeConcepts } from '@/components/home/HomeConcepts';
import { HomeFeaturedPiece } from '@/components/home/HomeFeaturedPiece';
import { HomeHero } from '@/components/home/HomeHero';
import { HomePaths } from '@/components/home/HomePaths';
import { HomePieces } from '@/components/home/HomePieces';
import { HomeProofCounter } from '@/components/home/HomeProofCounter';
import { HomeSymptoms } from '@/components/home/HomeSymptoms';
import '@/components/home/HomeSections.css';
import { buildHomePageData } from '@/lib/home-data';
import { UI_STRINGS } from '@/lib/ui-strings';

export const metadata: Metadata = {
  title: 'frontend.rocks: Frontend, with receipts',
  description: UI_STRINGS.brand.heroSubtitle,
  openGraph: {
    title: 'frontend.rocks: Frontend, with receipts',
    description: UI_STRINGS.brand.heroSubtitle,
    url: 'https://frontend.rocks/',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'frontend.rocks: Frontend, with receipts',
    description: UI_STRINGS.brand.heroSubtitle,
  },
};

export default function HomePage() {
  const data = buildHomePageData();

  return (
    <div className="home-page">
      <HomeHero
        quickChips={data.quickChips}
        fallbackSearchItems={data.fallbackSearchItems}
      />
      <HomeProofCounter />
      <HomeFeaturedPiece piece={data.featuredPiece} />
      <HomePieces pieces={data.pieces} />
      <HomeSymptoms symptoms={data.symptoms} />
      <HomePaths paths={data.paths} />
      <HomeConcepts
        domainCounts={data.domainCounts}
        latestConcepts={data.latestConcepts}
      />
      <HomeChangelog entries={data.changelog} />
    </div>
  );
}
