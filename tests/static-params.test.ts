import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PLACEHOLDER_PARAM, withPlaceholder } from '@/lib/static-params';
import { removePlaceholders } from '../scripts/postbuild/remove-placeholders';

describe('withPlaceholder', () => {
  it('returns the placeholder entry when values is empty', () => {
    expect(withPlaceholder('id', [])).toEqual([{ id: PLACEHOLDER_PARAM }]);
  });

  it('maps non-empty values directly without placeholder', () => {
    expect(withPlaceholder('id', ['alpha', 'beta'])).toEqual([
      { id: 'alpha' },
      { id: 'beta' },
    ]);
  });
});

describe('removePlaceholders', () => {
  it('removes __none__ directories and files recursively', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fr-placeholders-'));
    try {
      const placeholderDir = path.join(tmp, 'deep-dives', PLACEHOLDER_PARAM);
      const keepDir = path.join(tmp, 'deep-dives', 'real-page');
      fs.mkdirSync(placeholderDir, { recursive: true });
      fs.mkdirSync(keepDir, { recursive: true });
      fs.writeFileSync(path.join(placeholderDir, 'index.html'), '<html></html>');
      fs.writeFileSync(path.join(keepDir, 'index.html'), '<html></html>');

      const removed = removePlaceholders(tmp);
      expect(removed).toEqual([path.join('deep-dives', PLACEHOLDER_PARAM)]);
      expect(fs.existsSync(placeholderDir)).toBe(false);
      expect(fs.existsSync(keepDir)).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
