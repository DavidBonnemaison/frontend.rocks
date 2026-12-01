import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Logo } from '@/components/ui/Logo/Logo';
import { SITE_ROOT } from '@/lib/paths';
import { buildIcoBuffer } from '../scripts/design/build-favicons';

function readPngDimensions(buf: Buffer): { width: number; height: number } {
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(buf.subarray(0, 8).equals(pngSig)).toBe(true);
  expect(buf.subarray(12, 16).toString('ascii')).toBe('IHDR');
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe('Logo component', () => {
  it('renders the wordmark variant by default at height 28 with accessible attributes and theme tokens', () => {
    const html = renderToStaticMarkup(React.createElement(Logo));
    const sourceSvg = fs.readFileSync(path.join(SITE_ROOT, 'design', 'logo', 'wordmark.svg'), 'utf-8');
    const pathMatch = sourceSvg.match(/d="([^"]+)"/);
    expect(pathMatch).not.toBeNull();

    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="frontend.rocks"');
    expect(html).toContain('viewBox="0 0 662 86"');
    expect(html).toContain('height="28"');
    expect(html).toContain('width="216"');
    expect(html).toContain('data-variant="wordmark"');
    expect(html).toContain('fill="currentColor"');
    expect(html).toContain('fill="var(--color-accent)"');
    expect(html).toContain(pathMatch![1]);
  });

  it('renders the square mark variant with custom height', () => {
    const html = renderToStaticMarkup(React.createElement(Logo, { variant: 'mark', height: 40 }));
    const sourceSvg = fs.readFileSync(path.join(SITE_ROOT, 'design', 'logo', 'mark.svg'), 'utf-8');
    const pathMatch = sourceSvg.match(/d="([^"]+)"/);
    expect(pathMatch).not.toBeNull();

    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="frontend.rocks"');
    expect(html).toContain('viewBox="0 0 128 128"');
    expect(html).toContain('height="40"');
    expect(html).toContain('width="40"');
    expect(html).toContain('data-variant="mark"');
    expect(html).toContain('fill="currentColor"');
    expect(html).toContain('fill="var(--color-accent)"');
    expect(html).toContain(pathMatch![1]);
  });
});

describe('Favicon assets', () => {
  const publicDir = path.join(SITE_ROOT, 'public');

  it('deploys public/favicon.svg byte-for-byte from design/logo/favicon.svg', () => {
    const src = fs.readFileSync(path.join(SITE_ROOT, 'design', 'logo', 'favicon.svg'));
    const pub = fs.readFileSync(path.join(publicDir, 'favicon.svg'));
    expect(pub.equals(src)).toBe(true);
  });

  it('provides PNG favicons with exact dimensions (16x16, 32x32, 180x180)', () => {
    expect(readPngDimensions(fs.readFileSync(path.join(publicDir, 'favicon-16x16.png')))).toEqual({
      width: 16,
      height: 16,
    });
    expect(readPngDimensions(fs.readFileSync(path.join(publicDir, 'favicon-32x32.png')))).toEqual({
      width: 32,
      height: 32,
    });
    expect(readPngDimensions(fs.readFileSync(path.join(publicDir, 'apple-touch-icon.png')))).toEqual({
      width: 180,
      height: 180,
    });
  });

  it('provides a multi-size public/favicon.ico containing 16x16 and 32x32 frames', () => {
    const ico = fs.readFileSync(path.join(publicDir, 'favicon.ico'));
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    const count = ico.readUInt16LE(4);
    expect(count).toBeGreaterThanOrEqual(2);

    const sizes: number[] = [];
    for (let i = 0; i < count; i++) {
      sizes.push(ico.readUInt8(6 + i * 16));
    }
    expect(sizes).toContain(16);
    expect(sizes).toContain(32);
  });

  it('packs PNG frames into a valid ICO container via buildIcoBuffer', () => {
    const fake16 = Buffer.from([1, 2, 3, 4]);
    const fake32 = Buffer.from([5, 6, 7, 8, 9]);
    const ico = buildIcoBuffer([
      { size: 16, png: fake16 },
      { size: 32, png: fake32 },
    ]);
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(2);
    expect(ico.readUInt8(6)).toBe(16);
    expect(ico.readUInt32LE(6 + 8)).toBe(fake16.length);
    expect(ico.readUInt8(6 + 16)).toBe(32);
    expect(ico.readUInt32LE(6 + 16 + 8)).toBe(fake32.length);
  });
});
