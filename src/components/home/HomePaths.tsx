import React from 'react';
import type { LearningPath } from '@/lib/schemas';
import { PathProgressBadge } from './PathProgressBadge';

export interface HomePathsProps {
  paths: LearningPath[];
  showAllLink?: boolean;
}

export function HomePaths({ paths, showAllLink = true }: HomePathsProps) {
  if (paths.length === 0) return null;

  return (
    <section className="home-section" aria-labelledby="home-paths-title">
      <div className="home-section-head">
        <h2 id="home-paths-title" className="home-section-label caps">
          Paths
        </h2>
        {showAllLink ? (
          <a href="/paths/" className="home-section-all caps">
            All paths →
          </a>
        ) : null}
      </div>

      <ol role="list" className="ruled-list home-paths-list">
        {paths.map((pathItem, idx) => (
          <li key={pathItem.id} className="home-path-item">
            <a href={`/paths/${pathItem.id}/`} className="home-path-row">
              <span className="home-path-num caps">{String(idx + 1).padStart(2, '0')}</span>
              <span className="home-path-main">
                <span className="home-path-title">{pathItem.title}</span>
                <span className="home-path-desc">{pathItem.description}</span>
              </span>
              <span className="home-path-meta meta">
                <span>{pathItem.concepts.length} concepts</span>
                <span aria-hidden="true">·</span>
                <span>{pathItem.estimatedMinutes} min</span>
                <PathProgressBadge conceptIds={pathItem.concepts} />
              </span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
