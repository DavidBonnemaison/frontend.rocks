import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProofReport } from '@/lib/crowd/report-schema';
import { clearKnownExpectationsCache } from '@/lib/crowd/known-expectations';

interface MockStore {
  get: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  setJSON: ReturnType<typeof vi.fn>;
}

let mockStore: MockStore;

vi.mock('@netlify/blobs', () => ({
  getStore: vi.fn(() => mockStore),
}));

import handler, { MAX_REPORTS_PER_DAY } from '../netlify/functions/proof-reports.mjs';

const VALID_REPORT: ProofReport = {
  v: 1,
  reportId: '550e8400-e29b-41d4-a716-446655440000',
  pageId: 'css-container-queries',
  client: {
    engine: 'chromium',
    brand: 'chrome',
    major: 131,
    os: 'linux',
    mobile: false,
  },
  results: [
    {
      experimentId: 'container-query-inline-size',
      expectKey: 'applies-at-480',
      status: 'pass',
      observedHash: 'a'.repeat(64),
    },
  ],
};

const CHROME_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function buildRequest(opts?: {
  method?: string;
  origin?: string | null;
  ua?: string;
  body?: string;
}): Request {
  const headers = new Headers();
  if (opts?.origin !== null) {
    headers.set('origin', opts?.origin ?? 'https://frontend.rocks');
  }
  headers.set('user-agent', opts?.ua ?? CHROME_UA);
  headers.set('content-type', 'application/json');
  const method = opts?.method ?? 'POST';
  return new Request('https://frontend.rocks/api/proof-reports', {
    method,
    headers,
    body: method === 'GET' || method === 'HEAD' ? undefined : (opts?.body ?? JSON.stringify(VALID_REPORT)),
  });
}

describe('POST /api/proof-reports handler', () => {
  const kv = new Map<string, unknown>();

  beforeEach(() => {
    vi.stubEnv('CROWD_REPORTS_ENABLED', 'true');
    clearKnownExpectationsCache();
    kv.clear();
    mockStore = {
      get: vi.fn(async (key: string) => (kv.has(key) ? String(kv.get(key)) : null)),
      set: vi.fn(async (key: string, value: string) => {
        kv.set(key, value);
      }),
      setJSON: vi.fn(async (key: string, value: unknown) => {
        kv.set(key, value);
      }),
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            experiments: {
              'container-query-inline-size': {
                'applies-at-480': { chromium: { status: 'pass' } },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    clearKnownExpectationsCache();
  });

  it('returns 204 and stores valid report + increments daily count', async () => {
    const req = buildRequest();
    const res = await handler(req);
    expect(res.status).toBe(204);
    expect(mockStore.setJSON).toHaveBeenCalledTimes(1);
    expect(mockStore.set).toHaveBeenCalledTimes(1);
    const [rawKey, storedReport] = mockStore.setJSON.mock.calls[0];
    expect(rawKey).toMatch(/^raw\/\d{4}-\d{2}-\d{2}\/550e8400-e29b-41d4-a716-446655440000$/);
    expect(storedReport).toEqual(VALID_REPORT);
  });

  it('returns 503 when CROWD_REPORTS_ENABLED is not true and performs no writes', async () => {
    vi.stubEnv('CROWD_REPORTS_ENABLED', 'false');
    const res = await handler(buildRequest());
    expect(res.status).toBe(503);
    expect(mockStore.setJSON).not.toHaveBeenCalled();
    expect(mockStore.set).not.toHaveBeenCalled();
  });

  it('returns 405 for non-POST methods', async () => {
    const res = await handler(buildRequest({ method: 'GET' }));
    expect(res.status).toBe(405);
    expect(mockStore.setJSON).not.toHaveBeenCalled();
  });

  it('returns 403 for disallowed or missing origin', async () => {
    const res1 = await handler(buildRequest({ origin: 'https://evil.example' }));
    expect(res1.status).toBe(403);
    const res2 = await handler(buildRequest({ origin: null }));
    expect(res2.status).toBe(403);
    expect(mockStore.setJSON).not.toHaveBeenCalled();
  });

  it('returns 413 when payload exceeds 8 KiB', async () => {
    const hugeBody = JSON.stringify({ ...VALID_REPORT, pad: 'x'.repeat(9000) });
    const res = await handler(buildRequest({ body: hugeBody }));
    expect(res.status).toBe(413);
    expect(mockStore.setJSON).not.toHaveBeenCalled();
  });

  it('returns 400 on invalid JSON or schema violation', async () => {
    const res1 = await handler(buildRequest({ body: '{not-json' }));
    expect(res1.status).toBe(400);
    const res2 = await handler(buildRequest({ body: JSON.stringify({ ...VALID_REPORT, extra: 1 }) }));
    expect(res2.status).toBe(400);
    expect(mockStore.setJSON).not.toHaveBeenCalled();
  });

  it('returns 422 when User-Agent engine family disagrees with client.engine', async () => {
    const firefoxUa = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';
    const res = await handler(buildRequest({ ua: firefoxUa }));
    expect(res.status).toBe(422);
    expect(mockStore.setJSON).not.toHaveBeenCalled();
  });

  it('returns 422 when an experimentId#expectKey is unknown', async () => {
    const unknownReport: ProofReport = {
      ...VALID_REPORT,
      results: [
        {
          experimentId: 'unknown-exp',
          expectKey: 'unknown-case',
          status: 'pass',
          observedHash: 'b'.repeat(64),
        },
      ],
    };
    const res = await handler(buildRequest({ body: JSON.stringify(unknownReport) }));
    expect(res.status).toBe(422);
    expect(mockStore.setJSON).not.toHaveBeenCalled();
  });

  it('returns 429 when daily cap is reached and performs no writes', async () => {
    const day = new Date().toISOString().slice(0, 10);
    kv.set(`count/${day}`, String(MAX_REPORTS_PER_DAY));
    const res = await handler(buildRequest());
    expect(res.status).toBe(429);
    expect(mockStore.setJSON).not.toHaveBeenCalled();
    expect(mockStore.set).not.toHaveBeenCalled();
  });

  it('never reads IP headers (x-forwarded-for, x-nf-client-connection-ip, client-ip)', async () => {
    const req = buildRequest();
    const spy = vi.spyOn(req.headers, 'get');
    const res = await handler(req);
    expect(res.status).toBe(204);

    const queried = spy.mock.calls.map(([name]) => name.toLowerCase());
    expect(queried).not.toContain('x-forwarded-for');
    expect(queried).not.toContain('x-nf-client-connection-ip');
    expect(queried).not.toContain('client-ip');
    expect(queried).not.toContain('cf-connecting-ip');
    expect(queried).not.toContain('true-client-ip');
  });
});
