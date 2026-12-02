const { pickLighthouseUrls } = require('./scripts/perf/lighthouse-urls.cjs');

module.exports = {
  ci: {
    collect: {
      startServerCommand: 'node scripts/perf/serve-dist.mjs ./dist',
      startServerReadyPattern: 'Listening on http://127.0.0.1:4177',
      url: pickLighthouseUrls('./dist').map((p) => `http://127.0.0.1:4177/${p}`),
      numberOfRuns: 2,
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.95 }],
        'categories:accessibility': ['error', { minScore: 1 }],
        'categories:best-practices': ['error', { minScore: 0.95 }],
        'categories:seo': ['error', { minScore: 1 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2000 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.05 }],
        'total-blocking-time': ['error', { maxNumericValue: 150 }],
      },
    },
    upload: { target: 'temporary-public-storage' },
  },
};
