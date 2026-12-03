import { describe, expect, it } from 'vitest';
import {
  detectClient,
  type CrowdNavigatorLike,
  type CrowdUserAgentData,
} from '@/lib/crowd/detect-client';
import { ProofReportClientSchema, type ProofReportClient } from '@/lib/crowd/report-schema';

interface ClientFixture {
  name: string;
  ua: string;
  uad?: CrowdUserAgentData;
  expectedWithUad: ProofReportClient;
  expectedWithoutUad: ProofReportClient;
}

const FIXTURES: ClientFixture[] = [
  {
    name: 'Chrome Windows',
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    uad: {
      brands: [
        { brand: 'Google Chrome', version: '131' },
        { brand: 'Chromium', version: '131' },
        { brand: 'Not_A Brand', version: '24' },
      ],
      platform: 'Windows',
      mobile: false,
    },
    expectedWithUad: { engine: 'chromium', brand: 'chrome', major: 131, os: 'windows', mobile: false },
    expectedWithoutUad: { engine: 'chromium', brand: 'chrome', major: 131, os: 'windows', mobile: false },
  },
  {
    name: 'Edge Windows',
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
    uad: {
      brands: [
        { brand: 'Microsoft Edge', version: '131' },
        { brand: 'Chromium', version: '131' },
        { brand: 'Not_A Brand', version: '24' },
      ],
      platform: 'Windows',
      mobile: false,
    },
    expectedWithUad: { engine: 'chromium', brand: 'edge', major: 131, os: 'windows', mobile: false },
    expectedWithoutUad: { engine: 'chromium', brand: 'edge', major: 131, os: 'windows', mobile: false },
  },
  {
    name: 'Chrome Android',
    ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.81 Mobile Safari/537.36',
    uad: {
      brands: [
        { brand: 'Google Chrome', version: '131' },
        { brand: 'Chromium', version: '131' },
      ],
      platform: 'Android',
      mobile: true,
    },
    expectedWithUad: { engine: 'chromium', brand: 'chrome', major: 131, os: 'android', mobile: true },
    expectedWithoutUad: { engine: 'chromium', brand: 'chrome', major: 131, os: 'android', mobile: true },
  },
  {
    name: 'Samsung Internet',
    ua: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36',
    uad: {
      brands: [
        { brand: 'Samsung Internet', version: '25' },
        { brand: 'Chromium', version: '121' },
      ],
      platform: 'Android',
      mobile: true,
    },
    expectedWithUad: {
      engine: 'chromium',
      brand: 'samsung-internet',
      major: 25,
      os: 'android',
      mobile: true,
    },
    expectedWithoutUad: {
      engine: 'chromium',
      brand: 'samsung-internet',
      major: 25,
      os: 'android',
      mobile: true,
    },
  },
  {
    name: 'Firefox desktop',
    ua: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
    uad: undefined,
    expectedWithUad: { engine: 'gecko', brand: 'firefox', major: 133, os: 'linux', mobile: false },
    expectedWithoutUad: { engine: 'gecko', brand: 'firefox', major: 133, os: 'linux', mobile: false },
  },
  {
    name: 'Firefox Android',
    ua: 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
    uad: undefined,
    expectedWithUad: { engine: 'gecko', brand: 'firefox', major: 133, os: 'android', mobile: true },
    expectedWithoutUad: { engine: 'gecko', brand: 'firefox', major: 133, os: 'android', mobile: true },
  },
  {
    name: 'Safari macOS',
    ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15',
    uad: undefined,
    expectedWithUad: { engine: 'webkit', brand: 'safari', major: 26, os: 'macos', mobile: false },
    expectedWithoutUad: { engine: 'webkit', brand: 'safari', major: 26, os: 'macos', mobile: false },
  },
  {
    name: 'Safari iOS',
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    uad: undefined,
    expectedWithUad: { engine: 'webkit', brand: 'safari', major: 18, os: 'ios', mobile: true },
    expectedWithoutUad: { engine: 'webkit', brand: 'safari', major: 18, os: 'ios', mobile: true },
  },
  {
    name: 'Chrome iOS',
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
    uad: undefined,
    expectedWithUad: { engine: 'webkit', brand: 'chrome', major: 131, os: 'ios', mobile: true },
    expectedWithoutUad: { engine: 'webkit', brand: 'chrome', major: 131, os: 'ios', mobile: true },
  },
  {
    name: 'Firefox iOS',
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15',
    uad: undefined,
    expectedWithUad: { engine: 'webkit', brand: 'firefox', major: 133, os: 'ios', mobile: true },
    expectedWithoutUad: { engine: 'webkit', brand: 'firefox', major: 133, os: 'ios', mobile: true },
  },
  {
    name: 'Brave macOS',
    ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    uad: {
      brands: [
        { brand: 'Brave', version: '131' },
        { brand: 'Chromium', version: '131' },
        { brand: 'Not_A Brand', version: '24' },
      ],
      platform: 'macOS',
      mobile: false,
    },
    expectedWithUad: { engine: 'chromium', brand: 'brave', major: 131, os: 'macos', mobile: false },
    // Brave announces itself as Chrome in UA when userAgentData is absent (expected fallback).
    expectedWithoutUad: { engine: 'chromium', brand: 'chrome', major: 131, os: 'macos', mobile: false },
  },
  {
    name: 'Opera Windows',
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0',
    uad: {
      brands: [
        { brand: 'Opera', version: '115' },
        { brand: 'Chromium', version: '130' },
      ],
      platform: 'Windows',
      mobile: false,
    },
    expectedWithUad: { engine: 'chromium', brand: 'opera', major: 115, os: 'windows', mobile: false },
    expectedWithoutUad: { engine: 'chromium', brand: 'opera', major: 115, os: 'windows', mobile: false },
  },
];

describe('detectClient', () => {
  it('has 12 distinct UA fixtures', () => {
    expect(FIXTURES).toHaveLength(12);
  });

  for (const fixture of FIXTURES) {
    it(`classifies ${fixture.name} with userAgentData`, () => {
      const result = detectClient({
        userAgent: fixture.ua,
        userAgentData: fixture.uad,
      });
      expect(ProofReportClientSchema.parse(result)).toEqual(fixture.expectedWithUad);
    });

    it(`classifies ${fixture.name} without userAgentData`, () => {
      const result = detectClient({
        userAgent: fixture.ua,
      });
      expect(ProofReportClientSchema.parse(result)).toEqual(fixture.expectedWithoutUad);
    });
  }

  it('reads only userAgent and userAgentData from navigator', () => {
    const accessed = new Set<string>();
    const target: CrowdNavigatorLike = {
      userAgent: FIXTURES[0].ua,
      userAgentData: FIXTURES[0].uad,
    };
    const proxy = new Proxy(target, {
      get(obj, prop, receiver) {
        if (typeof prop === 'string') accessed.add(prop);
        return Reflect.get(obj, prop, receiver);
      },
    });

    detectClient(proxy);
    expect([...accessed].sort()).toEqual(['userAgent', 'userAgentData']);
  });
});
