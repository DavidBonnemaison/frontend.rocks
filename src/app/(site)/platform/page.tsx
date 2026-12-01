import React from 'react';
import type { Metadata } from 'next';
import '@/components/hubs/Hubs.css';
import { getVisibleNav } from '@/lib/navigation';
import { SITE_URL } from '@/lib/seo-schema';

export const metadata: Metadata = {
  title: 'Platform | frontend.rocks',
  description: 'Track what shipped in the web platform, compare native primitives against legacy workarounds, and follow engine shifts.',
  alternates: {
    canonical: `${SITE_URL}/platform/`,
  },
};

export default function PlatformHubPage() {
  const sections = getVisibleNav();
  const platformSection = sections.find((s) => s.id === 'platform');
  const links = platformSection?.links ?? [];

  return (
    <div className="hub-page">
      <header className="hub-header">
        <h1 className="hub-title">Platform</h1>
        <p className="hub-intro">
          What shipped in browsers, what replaces old workarounds, and where engines differ.
        </p>
      </header>

      <ul role="list" className="ruled-list hub-list">
        {links.map((link) => (
          <li key={link.href}>
            <a href={link.href} className="hub-row">
              <span className="hub-row-main">
                <span className="hub-row-title">{link.title}</span>
                <span className="hub-row-desc">{link.description}</span>
              </span>
              <span className="caps hub-row-meta">Open →</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
