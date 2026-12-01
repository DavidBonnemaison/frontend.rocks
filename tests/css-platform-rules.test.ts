import fs from 'node:fs';
import path from 'node:path';
import postcss, { type AtRule, type Node, type Rule } from 'postcss';
import { describe, expect, it } from 'vitest';
import { SITE_ROOT } from '@/lib/paths';

function listCssFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listCssFiles(full));
    } else if (entry.name.endsWith('.css')) {
      results.push(full);
    }
  }
  return results.sort();
}

const POPOVER_OR_DIALOG_SUBJECT_RE =
  /(\[popover(?:\s*=|\s*\])|(^|[\s>+~,(])dialog(?![a-zA-Z0-9_-])|\.(?:ui-popover|nav-menu-popover|claim-popover|ui-dialog|mobile-nav-dialog|cmdk-dialog)(?![a-zA-Z0-9_-]))/i;

const FORBIDDEN_CONTENT_VISIBILITY_SELECTOR_RE =
  /(\.(?:prose|article|article-grid)(?![a-zA-Z0-9_-])|\.(?:article|article-grid)[\s>+~]+section(?![a-zA-Z0-9_-]))/i;

function subjectCompoundSelector(selector: string): string {
  const parts = selector.trim().split(/[\s>+~]+/);
  return parts[parts.length - 1] ?? selector;
}

// Matches nonzero time values like 150ms, 0.2s, .3s, 2s (excludes 0s, 0ms, 0.0s, and var(--dur-*))
const HARDCODED_NONZERO_DURATION_RE =
  /(?:^|[\s,(])(?!0+(?:\.0+)?m?s\b)(?:\d*\.\d+|\d+)m?s\b/i;

function isInsideReducedMotionNoPreference(node: Node): boolean {
  let cur: Node | undefined = node.parent;
  while (cur) {
    if (
      cur.type === 'atrule' &&
      (cur as AtRule).name.toLowerCase() === 'media' &&
      /prefers-reduced-motion\s*:\s*no-preference/i.test((cur as AtRule).params)
    ) {
      return true;
    }
    cur = cur.parent;
  }
  return false;
}

function isInsideLegacyLayer(node: Node): boolean {
  let cur: Node | undefined = node.parent;
  while (cur) {
    if (
      cur.type === 'atrule' &&
      (cur as AtRule).name.toLowerCase() === 'layer' &&
      (cur as AtRule).params.trim() === 'legacy'
    ) {
      return true;
    }
    cur = cur.parent;
  }
  return false;
}

export function checkCssPlatformRules(css: string, fileLabel: string): string[] {
  const errors: string[] = [];
  const root = postcss.parse(css, { from: fileLabel });

  root.walkRules((rule: Rule) => {
    const selectors = rule.selectors ?? [rule.selector];

    rule.walkDecls((decl) => {
      const prop = decl.prop.toLowerCase();
      const value = decl.value.trim();

      if (prop === 'z-index') {
        for (const sel of selectors) {
          if (POPOVER_OR_DIALOG_SUBJECT_RE.test(subjectCompoundSelector(sel))) {
            errors.push(`${fileLabel}: z-index forbidden on top-layer selector "${sel}"`);
          }
        }
      }

      if (prop === 'content-visibility' && value.toLowerCase() !== 'visible') {
        for (const sel of selectors) {
          if (FORBIDDEN_CONTENT_VISIBILITY_SELECTOR_RE.test(sel)) {
            errors.push(
              `${fileLabel}: content-visibility forbidden on article/prose selector "${sel}"`
            );
          }
        }
      }

      if (
        (prop === 'animation' ||
          prop === 'animation-duration' ||
          prop === 'transition' ||
          prop === 'transition-duration') &&
        !isInsideLegacyLayer(decl) &&
        !isInsideReducedMotionNoPreference(decl)
      ) {
        if (HARDCODED_NONZERO_DURATION_RE.test(value)) {
          errors.push(
            `${fileLabel}: hardcoded duration in "${prop}: ${value}" on "${rule.selector}" (use var(--dur-*) or wrap in @media (prefers-reduced-motion: no-preference))`
          );
        }
      }
    });
  });

  return errors;
}

describe('CSS platform rules guardrails', () => {
  it('enforces no z-index on popover/dialog, no content-visibility on article/prose, and tokenized durations across src/**/*.css', () => {
    const srcDir = path.join(SITE_ROOT, 'src');
    const files = listCssFiles(srcDir);
    expect(files.length).toBeGreaterThan(0);

    const allErrors: string[] = [];
    for (const file of files) {
      const rel = path.relative(SITE_ROOT, file);
      const css = fs.readFileSync(file, 'utf-8');
      allErrors.push(...checkCssPlatformRules(css, rel));
    }

    expect(allErrors).toEqual([]);
  });

  it('rejects forbidden z-index, content-visibility, and hardcoded durations (negative cases)', () => {
    const bad = `
      @layer reset, tokens, base, legacy, layout, components, utilities;
      @layer components {
        [popover] { z-index: 999; }
        dialog { z-index: 50; }
        .article-grid { content-visibility: auto; }
        .card { transition: opacity 200ms ease-out; }
      }
    `;
    const errs = checkCssPlatformRules(bad, 'negative.css');
    expect(errs).toHaveLength(4);
  });
});
