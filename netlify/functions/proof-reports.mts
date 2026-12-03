import { getStore } from '@netlify/blobs';
import { ProofReportSchema } from '../../src/lib/crowd/report-schema';
import { engineFamilyFromUserAgent } from '../../src/lib/crowd/ua-family';
import { loadKnownExpectations } from '../../src/lib/crowd/known-expectations';

const ALLOWED_ORIGINS = [/^https:\/\/frontend\.rocks$/];
const MAX_BYTES = 8 * 1024;
export const MAX_REPORTS_PER_DAY = 2000;

export default async function handler(req: Request): Promise<Response> {
  if (process.env.CROWD_REPORTS_ENABLED !== 'true') {
    return new Response(null, { status: 503 });
  }
  if (req.method !== 'POST') {
    return new Response(null, { status: 405 });
  }
  const origin = req.headers.get('origin') ?? '';
  if (!ALLOWED_ORIGINS.some((re) => re.test(origin))) {
    return new Response(null, { status: 403 });
  }

  const raw = await req.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BYTES) {
    return new Response(null, { status: 413 });
  }

  let parsed;
  try {
    parsed = ProofReportSchema.parse(JSON.parse(raw));
  } catch {
    return new Response(null, { status: 400 });
  }

  if (engineFamilyFromUserAgent(req.headers.get('user-agent') ?? '') !== parsed.client.engine) {
    return new Response(null, { status: 422 });
  }

  let known: Set<string>;
  try {
    known = await loadKnownExpectations(new URL('/data/results.json', req.url));
  } catch {
    return new Response(null, { status: 503 });
  }

  if (!parsed.results.every((r) => known.has(`${r.experimentId}#${r.expectKey}`))) {
    return new Response(null, { status: 422 });
  }

  const store = getStore('crowd-reports');
  const day = new Date().toISOString().slice(0, 10);
  const count = Number((await store.get(`count/${day}`)) ?? '0');
  if (count >= MAX_REPORTS_PER_DAY) {
    return new Response(null, { status: 429 });
  }

  await store.setJSON(`raw/${day}/${parsed.reportId}`, parsed);
  await store.set(`count/${day}`, String(count + 1));
  return new Response(null, { status: 204 });
}

export const config = {
  path: '/api/proof-reports',
  // Rate limiting Netlify: verify syntax and availability on the account plan before enabling, e.g.:
  // rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
