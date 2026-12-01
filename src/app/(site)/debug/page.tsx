import React from 'react';
import type { Metadata } from 'next';
import { HomeSymptoms } from '@/components/home/HomeSymptoms';
import '@/components/home/HomeSections.css';
import '@/components/hubs/Hubs.css';
import { getAllAutopsies } from '@/lib/content-loader';
import { SITE_URL } from '@/lib/seo-schema';
import { getAllSymptoms } from '@/lib/symptoms/loader';

export const metadata: Metadata = {
  title: 'Debug | frontend.rocks',
  description: 'Start from a production symptom, inspect a reconstructed autopsy, or drop a trace.',
  alternates: {
    canonical: `${SITE_URL}/debug/`,
  },
};

export default function DebugHubPage() {
  const symptoms = getAllSymptoms();
  const autopsies = getAllAutopsies();

  const entries = [
    {
      href: '/symptoms/',
      title: 'Symptoms',
      description: 'Start from the error message, layout glitch, or Web Vitals regression you see.',
      meta: `${symptoms.length} symptoms`,
    },
    {
      href: '/autopsies/',
      title: 'Autopsies',
      description: 'Cross-layer production incidents, reconstructed from symptom to root invariant.',
      meta: `${autopsies.length} cases`,
    },
    {
      href: '/diagnose/',
      title: 'Trace analyzer',
      description: 'Drop a Chrome Performance trace or a HAR file to diagnose bottlenecks locally.',
      meta: 'Local tool',
    },
  ];

  const recentSymptoms = symptoms.slice(0, 6).map((s) => ({
    id: s.frontmatter.id,
    title: s.frontmatter.title,
    href: `/symptoms/${s.frontmatter.id}/`,
  }));

  return (
    <div className="hub-page">
      <header className="hub-header">
        <h1 className="hub-title">Debug</h1>
        <p className="hub-intro">
          Start from what broke in production and trace it down to the browser mechanism.
        </p>
      </header>

      <ul role="list" className="ruled-list hub-list">
        {entries.map((entry) => (
          <li key={entry.href}>
            <a href={entry.href} className="hub-row">
              <span className="hub-row-main">
                <span className="hub-row-title">{entry.title}</span>
                <span className="hub-row-desc">{entry.description}</span>
              </span>
              <span className="meta hub-row-meta">{entry.meta}</span>
            </a>
          </li>
        ))}
      </ul>

      <HomeSymptoms symptoms={recentSymptoms} />
    </div>
  );
}
