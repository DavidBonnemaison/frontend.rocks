export const PLACEHOLDER_PARAM = '__none__';

/**
 * Returns static param entries for `generateStaticParams`, or a single placeholder
 * entry when the list is empty so Next.js `output: 'export'` does not fail.
 * Placeholder output directories are removed post-build by `remove-placeholders.ts`.
 */
export function withPlaceholder<K extends string>(
  key: K,
  values: string[]
): Array<Record<K, string>> {
  return values.length > 0
    ? values.map((v) => ({ [key]: v }) as Record<K, string>)
    : [{ [key]: PLACEHOLDER_PARAM } as Record<K, string>];
}
