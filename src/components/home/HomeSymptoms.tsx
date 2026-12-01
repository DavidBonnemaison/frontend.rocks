import React from 'react';
import { ArrowRight, XCircle } from 'lucide-react';

export interface HomeSymptomRow {
  id: string;
  title: string;
  href: string;
}

export interface HomeSymptomsProps {
  symptoms: HomeSymptomRow[];
}

export function HomeSymptoms({ symptoms }: HomeSymptomsProps) {
  if (symptoms.length === 0) return null;

  return (
    <section className="home-section" aria-labelledby="home-symptoms-title">
      <div className="home-section-head">
        <div>
          <h2 id="home-symptoms-title" className="home-section-label caps">
            What&apos;s broken?
          </h2>
          <p className="home-section-sub">
            Paste-ready answers for the errors you actually see.
          </p>
        </div>
        <a href="/symptoms/" className="home-section-all caps">
          All symptoms →
        </a>
      </div>

      <ul role="list" className="ruled-list home-console-list">
        {symptoms.map((symptom) => (
          <li key={symptom.id} className="home-console-item">
            <a
              href={symptom.href}
              className="home-console-row"
              data-analytics-event="symptom_search"
              data-analytics-target={symptom.id}
            >
              <XCircle
                size={16}
                strokeWidth={1.5}
                className="home-console-icon u-shrink-0"
                aria-hidden="true"
              />
              <span className="home-console-text meta">{symptom.title}</span>
              <ArrowRight
                size={16}
                strokeWidth={1.5}
                className="home-console-arrow u-shrink-0"
                aria-hidden="true"
              />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
