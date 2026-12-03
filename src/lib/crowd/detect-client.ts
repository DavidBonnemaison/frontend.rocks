import type { CrowdBrand, CrowdEngine, CrowdOs, ProofReportClient } from './report-schema';

export interface CrowdUaBrand {
  brand: string;
  version: string;
}

export interface CrowdUserAgentData {
  brands?: readonly CrowdUaBrand[];
  platform?: string;
  mobile?: boolean;
}

export interface CrowdNavigatorLike {
  userAgent?: string;
  userAgentData?: CrowdUserAgentData;
}

function clampMajor(raw: string | undefined): number {
  if (!raw) return 1;
  const match = raw.match(/\d+/);
  if (!match) return 1;
  const n = Number.parseInt(match[0], 10);
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 999) return 999;
  return n;
}

function findBrand(
  brands: readonly CrowdUaBrand[] | undefined,
  pattern: RegExp
): CrowdUaBrand | undefined {
  if (!brands) return undefined;
  return brands.find((b) => pattern.test(b.brand));
}

function matchVersion(ua: string, pattern: RegExp): number | null {
  const m = ua.match(pattern);
  if (!m || !m[1]) return null;
  return clampMajor(m[1]);
}

function detectOs(ua: string, platform: string | undefined): CrowdOs {
  if (platform && platform.trim().length > 0) {
    const p = platform.trim().toLowerCase();
    if (p.includes('win')) return 'windows';
    if (p === 'macos' || p.includes('mac os') || p === 'macintel') return 'macos';
    if (p.includes('android')) return 'android';
    if (p === 'ios' || p.includes('iphone') || p.includes('ipad')) return 'ios';
    if (p.includes('chrome os') || p.includes('chromeos') || p.includes('cros')) return 'chromeos';
    if (p.includes('linux')) return 'linux';
  }

  // Order matters: iOS UAs include "like Mac OS X", Android and CrOS UAs include "Linux".
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  if (/\bCrOS\b/i.test(ua)) return 'chromeos';
  if (/Windows/i.test(ua)) return 'windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macos';
  if (/Linux/i.test(ua)) return 'linux';
  return 'other';
}

function detectMobile(ua: string, uadMobile: boolean | undefined): boolean {
  if (typeof uadMobile === 'boolean') return uadMobile;
  return /Mobi|iPhone|iPod/i.test(ua);
}

/**
 * Classifies the reader's browser into coarse engine, brand, major version, OS, and mobile flag.
 * Reads ONLY `userAgent` and `userAgentData` (never screen, language, timezone, or anything else).
 */
export function detectClient(
  nav: CrowdNavigatorLike = typeof navigator !== 'undefined'
    ? (navigator as unknown as CrowdNavigatorLike)
    : {}
): ProofReportClient {
  const ua = typeof nav.userAgent === 'string' ? nav.userAgent : '';
  const uad = nav.userAgentData;
  const brands = Array.isArray(uad?.brands) ? uad.brands : undefined;
  const os = detectOs(ua, typeof uad?.platform === 'string' ? uad.platform : undefined);
  const mobile = detectMobile(ua, typeof uad?.mobile === 'boolean' ? uad.mobile : undefined);

  // iOS: all browsers on iOS use WebKit regardless of brand.
  if (os === 'ios' || (/iPhone|iPad|iPod/i.test(ua) && /AppleWebKit\//i.test(ua))) {
    const crios = matchVersion(ua, /CriOS\/(\d+)/);
    if (crios !== null) {
      return { engine: 'webkit', brand: 'chrome', major: crios, os: 'ios', mobile };
    }
    const fxios = matchVersion(ua, /FxiOS\/(\d+)/);
    if (fxios !== null) {
      return { engine: 'webkit', brand: 'firefox', major: fxios, os: 'ios', mobile };
    }
    const edgios = matchVersion(ua, /EdgiOS\/(\d+)/);
    if (edgios !== null) {
      return { engine: 'webkit', brand: 'edge', major: edgios, os: 'ios', mobile };
    }
    const opios = matchVersion(ua, /OPiOS\/(\d+)/);
    if (opios !== null) {
      return { engine: 'webkit', brand: 'opera', major: opios, os: 'ios', mobile };
    }
    const safariMajor =
      matchVersion(ua, /Version\/(\d+)/) ??
      matchVersion(ua, /OS\s+(\d+)[_.]/) ??
      matchVersion(ua, /AppleWebKit\/(\d+)/) ??
      1;
    return { engine: 'webkit', brand: 'safari', major: safariMajor, os: 'ios', mobile };
  }

  // 1. Chromium family: userAgentData.brands has "Chromium", or UA has Chrome/, Chromium/, or SamsungBrowser/.
  const chromiumBrand = findBrand(brands, /^Chromium$/i);
  const isChromiumUa = /Chrome\/|Chromium\/|SamsungBrowser\//.test(ua);
  if (chromiumBrand || isChromiumUa) {
    const engine: CrowdEngine = 'chromium';

    const edgeBrand = findBrand(brands, /Microsoft Edge/i);
    const edgeUa = matchVersion(ua, /Edg(?:A)?\/(\d+)/);
    if (edgeBrand || edgeUa !== null) {
      const major = edgeBrand ? clampMajor(edgeBrand.version) : (edgeUa ?? 1);
      return { engine, brand: 'edge', major, os, mobile };
    }

    const operaBrand = findBrand(brands, /^Opera$/i);
    const operaUa = matchVersion(ua, /OPR\/(\d+)/);
    if (operaBrand || operaUa !== null) {
      const major = operaBrand ? clampMajor(operaBrand.version) : (operaUa ?? 1);
      return { engine, brand: 'opera', major, os, mobile };
    }

    const braveBrand = findBrand(brands, /^Brave$/i);
    if (braveBrand) {
      return { engine, brand: 'brave', major: clampMajor(braveBrand.version), os, mobile };
    }

    const samsungBrand = findBrand(brands, /Samsung Internet/i);
    const samsungUa = matchVersion(ua, /SamsungBrowser\/(\d+)/);
    if (samsungBrand || samsungUa !== null) {
      const major = samsungBrand ? clampMajor(samsungBrand.version) : (samsungUa ?? 1);
      return { engine, brand: 'samsung-internet', major, os, mobile };
    }

    const chromeBrand = findBrand(brands, /Google Chrome/i);
    const chromeUa = matchVersion(ua, /Chrome\/(\d+)/) ?? matchVersion(ua, /Chromium\/(\d+)/);
    const major = chromeBrand
      ? clampMajor(chromeBrand.version)
      : chromiumBrand
        ? clampMajor(chromiumBrand.version)
        : (chromeUa ?? 1);
    return { engine, brand: 'chrome', major, os, mobile };
  }

  // 2. Gecko family: Firefox/ and Gecko/ in UA.
  if (/Firefox\//.test(ua) && /\bGecko\/\d/.test(ua)) {
    const major = matchVersion(ua, /Firefox\/(\d+)/) ?? 1;
    return { engine: 'gecko', brand: 'firefox', major, os, mobile };
  }

  // 3. WebKit family (non-iOS): AppleWebKit/ without Chrome/ or Chromium/.
  if (/AppleWebKit\//.test(ua) && !/Chrome\/|Chromium\//.test(ua)) {
    const brand: CrowdBrand = /Safari\//.test(ua) ? 'safari' : 'other';
    const major = matchVersion(ua, /Version\/(\d+)/) ?? matchVersion(ua, /AppleWebKit\/(\d+)/) ?? 1;
    return { engine: 'webkit', brand, major, os, mobile };
  }

  // Fallback (should not happen for modern browsers).
  return { engine: 'chromium', brand: 'other', major: 1, os, mobile };
}
