import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BuiltWith } from '@/components/layout/BuiltWith';
import { BUILT_WITH } from '@/config/built-with';
import { CONTENT_DIR } from '@/lib/paths';
import { getBcdSupport } from '@/lib/proof/support/bcd';

describe('BUILT_WITH configuration and component', () => {
  it('defines 15 unique kebab-case entries matching real concepts and BCD keys', () => {
    expect(BUILT_WITH).toHaveLength(15);

    const seenIds = new Set<string>();
    for (const entry of BUILT_WITH) {
      expect(entry.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(seenIds.has(entry.id)).toBe(false);
      seenIds.add(entry.id);

      const conceptFile = path.join(CONTENT_DIR, 'concepts', `${entry.conceptId}.mdx`);
      expect(
        fs.existsSync(conceptFile),
        `Missing concept file for built-with entry "${entry.id}": ${conceptFile}`
      ).toBe(true);

      const bcd = getBcdSupport(entry.bcdKey);
      expect(
        bcd.exists,
        `Unknown BCD key "${entry.bcdKey}" for built-with entry "${entry.id}"`
      ).toBe(true);

      expect(entry.usedFor.trim().length).toBeGreaterThan(10);
      expect(entry.howToCheck.trim().length).toBeGreaterThan(10);
    }
  });

  it('links only proven concepts and renders unproven ones as plain text', () => {
    const html = renderToStaticMarkup(
      React.createElement(BuiltWith, {
        provenConceptIds: new Set(['css-cascade-layers']),
      })
    );

    expect(html).toContain('href="/concepts/css-cascade-layers/"');
    expect(html).not.toContain('href="/concepts/css-container-queries/"');
    expect(html).toContain('data-built-with-unproven="css-container-queries"');
    expect(html).toContain('href="/colophon/"');
  });
});
