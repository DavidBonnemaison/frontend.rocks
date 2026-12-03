const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

interface CacheEntry {
  url: string;
  loadedAt: number;
  expectations: Set<string>;
}

let cached: CacheEntry | null = null;

export function clearKnownExpectationsCache(): void {
  cached = null;
}

/**
 * Loads `/data/results.json` from the same site and builds the Set of known
 * `${experimentId}#${expectKey}` pairs, cached in module memory for 1 hour.
 */
export async function loadKnownExpectations(
  url: URL | string,
  options?: { fetchFn?: typeof fetch; now?: number; forceRefresh?: boolean }
): Promise<Set<string>> {
  const urlStr = typeof url === 'string' ? url : url.toString();
  const now = options?.now ?? Date.now();
  const fetchFn = options?.fetchFn ?? fetch;

  if (
    !options?.forceRefresh &&
    cached &&
    cached.url === urlStr &&
    now - cached.loadedAt < CACHE_TTL_MS
  ) {
    return cached.expectations;
  }

  const res = await fetchFn(urlStr, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch known expectations from ${urlStr} (${res.status})`);
  }

  const json = (await res.json()) as {
    experiments?: Record<string, Record<string, unknown>>;
  };

  const expectations = new Set<string>();
  const experiments = json.experiments ?? {};
  for (const [experimentId, cases] of Object.entries(experiments)) {
    if (!cases || typeof cases !== 'object') continue;
    for (const expectKey of Object.keys(cases)) {
      expectations.add(`${experimentId}#${expectKey}`);
    }
  }

  cached = { url: urlStr, loadedAt: now, expectations };
  return expectations;
}
