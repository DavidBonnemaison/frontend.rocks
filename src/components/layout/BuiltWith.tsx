import React from 'react';
import { BUILT_WITH, type BuiltWithEntry } from '@/config/built-with';
import { getAllConcepts } from '@/lib/content-loader';
import './BuiltWith.css';

export interface BuiltWithProps {
  entries?: readonly BuiltWithEntry[];
  provenConceptIds?: ReadonlySet<string>;
}

/** Server component listing the platform features used to build this site. */
export function BuiltWith({ entries = BUILT_WITH, provenConceptIds }: BuiltWithProps) {
  const provenIds =
    provenConceptIds ??
    new Set(
      getAllConcepts()
        .filter((c) => c.frontmatter.proof_status === 'proven')
        .map((c) => c.frontmatter.id)
    );

  return (
    <div className="built-with meta" data-testid="built-with">
      <span className="built-with-label caps">Built with</span>
      <ul role="list" className="built-with-list">
        {entries.map((entry, idx) => {
          const isProven = provenIds.has(entry.conceptId);
          return (
            <li key={entry.id} className="built-with-item">
              {idx > 0 ? (
                <span className="built-with-sep" aria-hidden="true">
                  ·
                </span>
              ) : null}
              {isProven ? (
                <a href={`/concepts/${entry.conceptId}/`} className="built-with-link">
                  {entry.label}
                </a>
              ) : (
                <span data-built-with-unproven={entry.conceptId}>{entry.label}</span>
              )}
            </li>
          );
        })}
      </ul>
      <a href="/colophon/" className="built-with-how caps">
        How →
      </a>
    </div>
  );
}
