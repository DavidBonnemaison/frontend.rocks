import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { mergeStylesheets } from '../scripts/postbuild/merge-stylesheets';

const tempDirs: string[] = [];

function makeTempDist(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fr-merge-css-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('postbuild merge-stylesheets', () => {
  it('merges multiple chunk stylesheets in order and keeps originals on disk', () => {
    const dist = makeTempDist();
    const chunksDir = path.join(dist, '_next', 'static', 'chunks');
    fs.mkdirSync(chunksDir, { recursive: true });
    fs.mkdirSync(path.join(dist, 'concepts', 'demo'), { recursive: true });

    const aPath = path.join(chunksDir, 'aaa.css');
    const bPath = path.join(chunksDir, 'bbb.css');
    fs.writeFileSync(aPath, '@charset "UTF-8";.a{color:red}');
    fs.writeFileSync(bPath, '.b{color:blue}');

    const htmlPath = path.join(dist, 'concepts', 'demo', 'index.html');
    fs.writeFileSync(
      htmlPath,
      '<!doctype html><html><head>' +
        '<link rel="preload" as="style" href="/_next/static/chunks/bbb.css"/>' +
        '<link rel="stylesheet" href="/_next/static/chunks/aaa.css" data-precedence="next"/>' +
        '<link rel="stylesheet" href="/_next/static/chunks/bbb.css" data-precedence="next"/>' +
        '</head><body><script>self.__next_f.push([1,":HL[\\"/_next/static/chunks/aaa.css\\",\\"style\\"]\\n:HL[\\"/_next/static/chunks/notfound.css\\",\\"style\\"]\\n{\\"href\\":\\"/_next/static/chunks/bbb.css\\"}"])</script></body></html>'
    );

    const res = mergeStylesheets(dist);
    expect(res).toEqual({ pagesMerged: 1, bundlesWritten: 1 });

    const updatedHtml = fs.readFileSync(htmlPath, 'utf-8');
    const bundleMatch = updatedHtml.match(/href="(\/_next\/static\/chunks\/bundle-[a-f0-9]{12}\.css)"/);
    expect(bundleMatch).toBeTruthy();
    const bundleHref = bundleMatch![1];
    expect(updatedHtml.match(/rel="stylesheet"/g)?.length).toBe(1);
    expect(updatedHtml).not.toContain('rel="preload" as="style"');
    expect(updatedHtml).not.toContain('/_next/static/chunks/aaa.css');
    expect(updatedHtml).not.toContain('/_next/static/chunks/bbb.css');
    expect(updatedHtml).toContain(`:HL[\\"${bundleHref}\\",\\"style\\"]`);
    expect(updatedHtml).toContain(`\\"href\\":\\"${bundleHref}\\"`);
    expect(updatedHtml).toContain('/_next/static/chunks/notfound.css');

    const bundleContent = fs.readFileSync(path.join(dist, bundleHref.slice(1)), 'utf-8');
    expect(bundleContent).toBe('.a{color:red}\n.b{color:blue}');
    expect(fs.existsSync(aPath)).toBe(true);
    expect(fs.existsSync(bPath)).toBe(true);
  });

  it('leaves pages with a single stylesheet untouched', () => {
    const dist = makeTempDist();
    const chunksDir = path.join(dist, '_next', 'static', 'chunks');
    fs.mkdirSync(chunksDir, { recursive: true });
    fs.writeFileSync(path.join(chunksDir, 'only.css'), '.only{display:block}');

    const original =
      '<!doctype html><html><head><link rel="stylesheet" href="/_next/static/chunks/only.css"/></head><body>ok</body></html>';
    const htmlPath = path.join(dist, 'index.html');
    fs.writeFileSync(htmlPath, original);

    const res = mergeStylesheets(dist);
    expect(res).toEqual({ pagesMerged: 0, bundlesWritten: 0 });
    expect(fs.readFileSync(htmlPath, 'utf-8')).toBe(original);
  });
});
