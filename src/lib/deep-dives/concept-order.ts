/**
 * Checks that every introduced concept has all of its `requires` prerequisites
 * (that are also part of the deep dive) introduced in an earlier group.
 * Prerequisites absent from the deep dive are treated as external and allowed.
 */
export function checkConceptOrder(
  introducedInOrder: string[][],
  relations: Map<string, string[]>
): { ok: boolean; violations: string[] } {
  const allInDeepDive = new Set<string>();
  for (const group of introducedInOrder) {
    for (const id of group) {
      allInDeepDive.add(id);
    }
  }

  const introducedSoFar = new Set<string>();
  const violations: string[] = [];

  for (let i = 0; i < introducedInOrder.length; i++) {
    const group = introducedInOrder[i];
    for (const conceptId of group) {
      const reqs = relations.get(conceptId) ?? [];
      for (const reqId of reqs) {
        if (!allInDeepDive.has(reqId)) continue; // external prerequisite
        if (!introducedSoFar.has(reqId)) {
          violations.push(
            `Concept "${conceptId}" (section ${i + 1}) requires "${reqId}", which has not been introduced yet.`
          );
        }
      }
    }
    for (const conceptId of group) {
      introducedSoFar.add(conceptId);
    }
  }

  return { ok: violations.length === 0, violations };
}

/** Builds a conceptId -> required conceptIds map from concept frontmatters. */
export function buildConceptRequiresMap(
  concepts: ReadonlyArray<{ id: string; relations: ReadonlyArray<{ type: string; target_id: string }> }>
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const c of concepts) {
    const reqs = c.relations.filter((r) => r.type === 'requires').map((r) => r.target_id);
    map.set(c.id, reqs);
  }
  return map;
}
