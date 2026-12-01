import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(__dirname, '..', '..');
const SOURCE_SVG = path.join(ROOT, 'design', 'logo', 'favicon.svg');
const PUBLIC_DIR = path.join(ROOT, 'public');

interface IconFrame {
  size: number;
  png: Buffer;
}

export function buildIcoBuffer(frames: IconFrame[]): Buffer {
  const headerSize = 6;
  const entrySize = 16;
  const directorySize = headerSize + entrySize * frames.length;
  const totalImageBytes = frames.reduce((sum, f) => sum + f.png.length, 0);
  const out = Buffer.alloc(directorySize + totalImageBytes);

  // ICONDIR header
  out.writeUInt16LE(0, 0); // reserved
  out.writeUInt16LE(1, 2); // type = ICO
  out.writeUInt16LE(frames.length, 4);

  let offset = directorySize;
  for (let i = 0; i < frames.length; i++) {
    const { size, png } = frames[i];
    const entryOffset = headerSize + i * entrySize;
    out.writeUInt8(size >= 256 ? 0 : size, entryOffset + 0);
    out.writeUInt8(size >= 256 ? 0 : size, entryOffset + 1);
    out.writeUInt8(0, entryOffset + 2); // colorCount
    out.writeUInt8(0, entryOffset + 3); // reserved
    out.writeUInt16LE(1, entryOffset + 4); // planes
    out.writeUInt16LE(32, entryOffset + 6); // bitCount
    out.writeUInt32LE(png.length, entryOffset + 8);
    out.writeUInt32LE(offset, entryOffset + 12);

    png.copy(out, offset);
    offset += png.length;
  }

  return out;
}

async function renderSvgToPng(
  page: import('@playwright/test').Page,
  svgDataUri: string,
  size: number,
): Promise<Buffer> {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;padding:0;width:${size}px;height:${size}px;overflow:hidden;background:transparent}img{display:block;width:${size}px;height:${size}px}</style></head><body><img src="${svgDataUri}" width="${size}" height="${size}" alt="" /></body></html>`,
    { waitUntil: 'load' },
  );
  return page.screenshot({
    type: 'png',
    clip: { x: 0, y: 0, width: size, height: size },
  });
}

async function main() {
  const svgContent = fs.readFileSync(SOURCE_SVG, 'utf-8');
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.svg'), svgContent, 'utf-8');

  const svgDataUri = `data:image/svg+xml;base64,${Buffer.from(svgContent, 'utf-8').toString('base64')}`;

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      colorScheme: 'light',
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    const png16 = await renderSvgToPng(page, svgDataUri, 16);
    const png32 = await renderSvgToPng(page, svgDataUri, 32);
    const png48 = await renderSvgToPng(page, svgDataUri, 48);
    const png180 = await renderSvgToPng(page, svgDataUri, 180);

    fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-16x16.png'), png16);
    fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-32x32.png'), png32);
    fs.writeFileSync(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), png180);
    fs.writeFileSync(
      path.join(PUBLIC_DIR, 'favicon.ico'),
      buildIcoBuffer([
        { size: 16, png: png16 },
        { size: 32, png: png32 },
        { size: 48, png: png48 },
      ]),
    );
  } finally {
    await browser.close();
  }

  console.log(
    'Generated public/favicon.svg, favicon-16x16.png, favicon-32x32.png, favicon.ico, apple-touch-icon.png',
  );
}

if (typeof require !== 'undefined' && require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
