import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import type { Metadata } from 'next';
import { Support } from '@/components/proof/Support';
import { DataTable } from '@/components/ui/DataTable/DataTable';
import { BUILT_WITH } from '@/config/built-with';
import { getAllConcepts } from '@/lib/content-loader';
import { SITE_ROOT } from '@/lib/paths';
import { SITE_URL } from '@/lib/seo-schema';
import './colophon.css';

export const metadata: Metadata = {
  title: 'Colophon | frontend.rocks',
  description:
    'Web platform primitives used to build frontend.rocks, where each one is applied, and how to inspect it in DevTools.',
  alternates: {
    canonical: `${SITE_URL}/colophon/`,
  },
};

function readPackageVersions(): { next: string | null; playwright: string | null } {
  try {
    const raw = fs.readFileSync(path.join(SITE_ROOT, 'package.json'), 'utf-8');
    const pkg = JSON.parse(raw) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const clean = (v?: string) => (v ? v.replace(/^[^0-9]*/, '') : null);
    return {
      next: clean(pkg.dependencies?.next),
      playwright: clean(pkg.devDependencies?.['@playwright/test']),
    };
  } catch {
    return { next: null, playwright: null };
  }
}

export default function ColophonPage() {
  const provenIds = new Set(
    getAllConcepts()
      .filter((c) => c.frontmatter.proof_status === 'proven')
      .map((c) => c.frontmatter.id)
  );
  const versions = readPackageVersions();

  const rows = BUILT_WITH.map((entry) => ({
    feature: provenIds.has(entry.conceptId) ? (
      <a href={`/concepts/${entry.conceptId}/`} className="colophon-feature-name">
        {entry.label}
      </a>
    ) : (
      <span className="colophon-feature-name">{entry.label}</span>
    ),
    usedFor: entry.usedFor,
    howToCheck: <span className="meta">{entry.howToCheck}</span>,
    support: <Support feature={entry.bcdKey} variant="badge" pageId="colophon" />,
  }));

  const stack = [
    {
      name: versions.next ? `Next.js ${versions.next}` : 'Next.js',
      desc: 'Static export to plain HTML, CSS, and minimal client islands with multi-page navigation.',
    },
    {
      name: 'Netlify',
      desc: 'Static hosting, HTTP redirects, and edge functions deployed from CI artifacts.',
    },
    {
      name: versions.playwright ? `Playwright ${versions.playwright}` : 'Playwright',
      desc: 'Automated Chromium, Firefox, and WebKit verification for browser experiments and end-to-end checks.',
    },
    {
      name: 'Gemini',
      desc: 'Assists with drafting and verification workflows behind the scenes; published claims are verified by machines.',
    },
  ];

  return (
    <div className="colophon-page">
      <header className="colophon-header">
        <div className="caps">Site architecture</div>
        <h1 className="colophon-title">Colophon</h1>
        <p className="colophon-intro">
          Every web platform feature below is active on this site right now—open DevTools to verify
          how it is used.
        </p>
      </header>

      <section className="colophon-section" aria-labelledby="colophon-features-heading">
        <h2 id="colophon-features-heading" className="colophon-section-title">
          Platform features in use
        </h2>
        <DataTable
          caption="Web platform features used to build frontend.rocks"
          columns={[
            { key: 'feature', label: 'Feature' },
            { key: 'usedFor', label: 'Where on this site' },
            { key: 'howToCheck', label: 'How to check' },
            { key: 'support', label: 'Support' },
          ]}
          rows={rows}
        />
      </section>

      <section className="colophon-section" aria-labelledby="colophon-stack-heading">
        <h2 id="colophon-stack-heading" className="colophon-section-title">
          Stack
        </h2>
        <dl className="colophon-stack-list ruled-list">
          {stack.map((item) => (
            <div key={item.name} className="colophon-stack-item">
              <dt className="colophon-stack-name meta">{item.name}</dt>
              <dd className="colophon-stack-desc">{item.desc}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
