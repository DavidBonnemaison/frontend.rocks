'use client';

import React from 'react';
import { SearchField } from '@/components/ui/SearchField/SearchField';

export function NotFoundSearch() {
  return (
    <SearchField
      id="not-found-search"
      label="Search frontend.rocks"
      placeholder="Search a concept, symptom, or API…"
      size="lg"
      onSubmit={(query) => {
        window.dispatchEvent(
          new CustomEvent('fr:open-search', {
            detail: { query },
          }),
        );
      }}
    />
  );
}
