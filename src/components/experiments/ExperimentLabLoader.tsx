'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ExperimentLabProps } from './types';

type ExperimentLabComponent = React.ComponentType<ExperimentLabProps>;

/**
 * Lazy-loads ExperimentLab when its figure enters (or nears) the viewport,
 * keeping experiment & instrument bundles out of the initial page JS.
 */
export function ExperimentLabLoader(props: ExperimentLabProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [Lab, setLab] = useState<ExperimentLabComponent | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loaded = false;

    const load = () => {
      if (loaded) return;
      loaded = true;
      void import('./ExperimentLab').then((mod) => {
        if (!cancelled) {
          setLab(() => mod.ExperimentLab);
        }
      });
    };

    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      load();
      return () => {
        cancelled = true;
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          load();
        }
      },
      { rootMargin: '200px 0px' }
    );
    observer.observe(el);

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, []);

  if (!Lab) {
    return (
      <div
        ref={hostRef}
        className="experiment-lab-placeholder meta"
        data-experiment-id={props.bundle.id}
        style={{ minHeight: '220px' }}
      >
        Loading experiment…
      </div>
    );
  }

  return <Lab {...props} />;
}
