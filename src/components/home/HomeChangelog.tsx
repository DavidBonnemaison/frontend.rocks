import React from 'react';

export interface HomeChangelogEntry {
  id: string;
  title: string;
  date: string;
  summary: string;
  href: string;
}

export interface HomeChangelogProps {
  entries: HomeChangelogEntry[];
}

export function HomeChangelog({ entries }: HomeChangelogProps) {
  if (entries.length === 0) return null;

  return (
    <section className="home-section" aria-labelledby="home-changelog-title">
      <div className="home-section-head">
        <h2 id="home-changelog-title" className="home-section-label caps">
          Recent changes
        </h2>
        <a href="/changelog/" className="home-section-all caps">
          Full changelog →
        </a>
      </div>

      <ul role="list" className="ruled-list">
        {entries.map((entry) => (
          <li key={entry.id} className="home-changelog-item">
            <a href={entry.href} className="home-changelog-row">
              <span className="meta home-changelog-date">{entry.date}</span>
              <span className="home-changelog-title">{entry.title}</span>
              <span className="home-changelog-summary">{entry.summary}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
