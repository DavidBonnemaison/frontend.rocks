import { describe, expect, it } from 'vitest';
import { checkConceptOrder } from '@/lib/deep-dives/concept-order';

describe('checkConceptOrder', () => {
  const relations = new Map<string, string[]>([
    ['a', []],
    ['b', ['a']],
    ['c', ['b', 'external-prereq']],
  ]);

  it('accepts a valid topological order', () => {
    const res = checkConceptOrder([['a'], ['b'], ['c']], relations);
    expect(res.ok).toBe(true);
    expect(res.violations).toEqual([]);
  });

  it('rejects an inverted order where a concept precedes its prerequisite', () => {
    const res = checkConceptOrder([['b'], ['a'], ['c']], relations);
    expect(res.ok).toBe(false);
    expect(res.violations.length).toBeGreaterThan(0);
    expect(res.violations[0]).toContain('"b"');
    expect(res.violations[0]).toContain('"a"');
  });

  it('allows external prerequisites not present in the deep dive', () => {
    const res = checkConceptOrder([['b'], ['c']], relations);
    expect(res.ok).toBe(true);
    expect(res.violations).toEqual([]);
  });
});
