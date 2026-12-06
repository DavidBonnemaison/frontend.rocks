import { describe, expect, it } from 'vitest';
import { computeMapLayout } from '../scripts/design/build-map-layout';
import { getAllConcepts } from '@/lib/content-loader';

describe('Force-directed map layout generator', () => {
  it('produces byte-for-byte identical output across consecutive runs', () => {
    const concepts = getAllConcepts();
    const first = computeMapLayout(concepts);
    const second = computeMapLayout(concepts);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });

  it('outputs schemaVersion 1, valid viewBox, nodes, edges, and domain labels', () => {
    const layout = computeMapLayout(getAllConcepts());
    expect(layout.schemaVersion).toBe(1);
    expect(layout.viewBox).toHaveLength(4);
    expect(layout.viewBox.every((n) => Number.isFinite(n))).toBe(true);
    expect(layout.nodes.length).toBeGreaterThan(0);
    const expectedDomains = new Set(layout.nodes.map((n) => n.domain)).size;
    expect(layout.domainLabels.length).toBe(expectedDomains);
    expect(layout.domainLabels.length).toBeGreaterThan(0);

    for (const node of layout.nodes) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
      expect(node.r).toBeGreaterThanOrEqual(4);
      expect(Math.round(node.x * 10) / 10).toBe(node.x);
      expect(Math.round(node.y * 10) / 10).toBe(node.y);
    }
  });
});
