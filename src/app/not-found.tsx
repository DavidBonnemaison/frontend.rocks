import React from 'react';
import type { Metadata } from 'next';
import { NotFoundSearch } from '@/components/layout/NotFoundSearch';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { getVisibleNav } from '@/lib/navigation';
import './not-found.css';

export const metadata: Metadata = {
  title: '404 — Page not found | frontend.rocks',
  description: 'The requested URL points to nothing published on frontend.rocks.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function NotFoundPage() {
  const sections = getVisibleNav();

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader sections={sections} />
      <main id="main" className="container">
        <section className="not-found-page" aria-labelledby="not-found-title">
          <div className="not-found-code" aria-hidden="true">
            404
          </div>
          <h1 id="not-found-title" className="not-found-title">
            This page never made it to paint.
          </h1>
          <p className="not-found-body">
            The URL points to nothing we&apos;ve published. Search for it, or start from a symptom.
          </p>
          <NotFoundSearch />
          <nav className="not-found-links caps" aria-label="Helpful destinations">
            <a href="/concepts/">Concepts</a>
            <a href="/symptoms/">Symptoms</a>
            <a href="/">Home</a>
          </nav>
        </section>
      </main>
      <SiteFooter sections={sections} />
    </>
  );
}
