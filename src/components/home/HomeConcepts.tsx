import React from 'react';
import { DomainLabel } from '@/components/ui/DomainLabel/DomainLabel';
import type { Domain } from '@/lib/schemas';

export interface HomeDomainCount {
  domain: Domain;
  count: number;
}

export interface HomeConceptSummary {
  id: string;
  title: string;
  domain: Domain;
  tldr: string;
}

export interface HomeConceptsProps {
  domainCounts: HomeDomainCount[];
  latestConcepts: HomeConceptSummary[];
}

export function HomeConcepts({ domainCounts, latestConcepts }: HomeConceptsProps) {
  return (
    <section className="home-section" aria-labelledby="home-concepts-title">
      <div className="home-section-head">
        <h2 id="home-concepts-title" className="home-section-label caps">
          Concepts
        </h2>
        <a href="/concepts/" className="home-section-all caps">
          All concepts →
        </a>
      </div>

      <ul role="list" className="home-domains-row">
        {domainCounts.map((item) => (
          <li key={item.domain} className="home-domain-pill">
            <DomainLabel domain={item.domain} href={`/concepts/?domain=${item.domain}`} />
            <span className="home-domain-count meta">{item.count}</span>
          </li>
        ))}
      </ul>

      {latestConcepts.length > 0 ? (
        <ul role="list" className="ruled-list home-concepts-list">
          {latestConcepts.map((concept) => (
            <li key={concept.id} className="home-concept-item">
              <a href={`/concepts/${concept.id}/`} className="home-concept-row">
                <DomainLabel domain={concept.domain} />
                <span
                  className="home-concept-title"
                  style={{ viewTransitionName: `concept-${concept.id}` }}
                >
                  {concept.title}
                </span>
                <span className="home-concept-tldr">{concept.tldr}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
