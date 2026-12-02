import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    'out/**',
    'dist/**',
    'build/**',
    'artifacts/**',
    'coverage/**',
    'test-results/**',
    'playwright-report/**',
    'next-env.d.ts',
    'public/**',
    'packages/*/dist/**',
    'content/.proof-cache/**',
    'content/.proof-results/**',
    '.proof-build/**',
    'dist-lab/**',
    'dist-lab-dev/**',
    'dist-fixtures/**',
    'tests/fixtures/sources/**',
    'scripts/perf/lighthouse-urls.cjs',
  ]),
  {
    // The site uses MPA navigation on purpose (EPIC-42 US-42.1): plain <a> links are required.
    rules: { '@next/next/no-html-link-for-pages': 'off' },
  },
  {
    files: ['src/**/*.{ts,tsx,js,jsx,mjs}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'next/link',
              message: 'Use plain <a> links: the site uses MPA navigation, see EPIC-42',
            },
            {
              name: 'next/navigation',
              importNames: ['useRouter'],
              message: 'Use plain <a> links: the site uses MPA navigation, see EPIC-42',
            },
          ],
        },
      ],
    },
  },
  {
    // Legacy debt measured on 2026-11-24. Do not add new occurrences: `npm run lint` fails above the ratchet.
    files: ['src/**/*.{ts,tsx,js,jsx,mjs}'],
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    files: ['**/*.cjs'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
]);
