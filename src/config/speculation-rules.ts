export const SPECULATION_RULES = {
  prerender: [
    {
      source: 'document',
      where: {
        and: [
          { href_matches: '/*' },
          { not: { href_matches: '/embed/*' } },
          { not: { href_matches: '/dev/*' } },
          { not: { href_matches: '/*.json' } },
          { not: { href_matches: '/*.md' } },
          { not: { href_matches: '/*.xml' } },
          { not: { href_matches: '/*.txt' } },
          { not: { selector_matches: '[rel~="nofollow"]' } },
        ],
      },
      eagerness: 'moderate',
    },
  ],
} as const;
