import React from 'react';
import type { Metadata } from 'next';
import { HomePaths } from '@/components/home/HomePaths';
import '@/components/home/HomeSections.css';
import '@/components/paths/Paths.css';
import { getLearningPaths } from '@/lib/content-loader';
import { SITE_URL } from '@/lib/seo-schema';

export const metadata: Metadata = {
  title: 'Paths | frontend.rocks',
  description: 'Guided sequences of browser internals concepts, from first principles to production.',
  alternates: {
    canonical: `${SITE_URL}/paths/`,
  },
};

export default function PathsIndexPage() {
  const paths = getLearningPaths();

  return (
    <div className="paths-page">
      <header className="paths-header">
        <h1 className="paths-title">Paths</h1>
        <p className="paths-subtitle">
          Guided sequences, from first principles to production.
        </p>
      </header>

      <HomePaths paths={paths} showAllLink={false} />
    </div>
  );
}
