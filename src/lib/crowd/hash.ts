import type { Json } from '../proof/define-experiment';
import { canonicalJson } from '../proof/runtime/canonical-json';

/**
 * Computes the 64-character lowercase hex SHA-256 digest of the canonical JSON
 * (sorted object keys) of `{ treatment, control }`.
 */
export async function hashObserved(observed: { treatment: Json; control: Json }): Promise<string> {
  const canonical = canonicalJson({ treatment: observed.treatment, control: observed.control });
  const bytes = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
