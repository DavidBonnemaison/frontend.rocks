import { getStore } from '@netlify/blobs';
import {
  CrowdAggregateSchema,
  emptyCrowdAggregate,
} from '../../src/lib/crowd/aggregate-schema';

const RESPONSE_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Netlify-CDN-Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
  'Cache-Control': 'public, max-age=300',
  'Access-Control-Allow-Origin': '*',
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response(null, { status: 405 });
  }

  const store = getStore('crowd-reports');
  const raw = await store.get('aggregate/latest', { type: 'json' });
  const parsed = raw ? CrowdAggregateSchema.safeParse(raw) : null;
  const payload = parsed?.success ? parsed.data : emptyCrowdAggregate();

  return new Response(req.method === 'HEAD' ? null : JSON.stringify(payload), {
    status: 200,
    headers: RESPONSE_HEADERS,
  });
}

export const config = {
  path: '/api/crowd-matrix',
};
