import type { CrowdEngine } from './report-schema';

/**
 * Minimal server-side engine family detection from User-Agent.
 * Used only as a coarse consistency check against `report.client.engine`.
 */
export function engineFamilyFromUserAgent(ua: string): CrowdEngine | null {
  if (!ua) return null;

  // All browsers on iOS run on WebKit.
  if (/iPhone|iPad|iPod/i.test(ua) && /AppleWebKit\//i.test(ua)) {
    return 'webkit';
  }

  // Gecko: Firefox/ and Gecko/<digits> (avoids matching "like Gecko").
  if (/Firefox\//.test(ua) && /\bGecko\/\d/.test(ua)) {
    return 'gecko';
  }

  // Chromium outside iOS.
  if (/Chrome\/|Chromium\/|SamsungBrowser\//.test(ua)) {
    return 'chromium';
  }

  // WebKit outside Chromium/iOS (e.g. Safari on macOS).
  if (/AppleWebKit\//.test(ua)) {
    return 'webkit';
  }

  return null;
}
