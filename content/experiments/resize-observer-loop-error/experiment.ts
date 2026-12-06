import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'resize-observer-loop-error',
  title: 'ResizeObserver loop error on unresolved ancestor size dependency',
  question: 'Does mutating an observed ancestor\'s size inside a child\'s ResizeObserver callback dispatch a ResizeObserver loop error on window?',
  kind: 'fixture',
  fixture: {
    html: '<div id="parent" class="parent"><div id="child" class="child">Observed child</div></div>',
    css: '.parent { width: 200px; background: #f1f5f9; border: 1px solid #94a3b8; padding: 0; box-sizing: border-box; } .child { width: 100%; height: 60px; background: #3b82f6; box-sizing: border-box; }',
    js: 'window.__errors = [];\nwindow.addEventListener("error", function(e) {\n  var msg = (e && e.message) ? e.message : String(e);\n  window.__errors.push(msg);\n});',
  },
  variants: {
    treatment: {
      label: 'Mutates observed ancestor size in callback',
      js: 'const parent = document.getElementById("parent");\nconst child = document.getElementById("child");\nlet loopCount = 0;\nconst ro = new ResizeObserver((entries) => {\n  for (const entry of entries) {\n    if (entry.target === child && loopCount < 5) {\n      loopCount++;\n      parent.style.width = Math.round(entry.contentRect.width + 10) + "px";\n    }\n  }\n});\nro.observe(parent);\nro.observe(child);',
    },
    control: {
      label: 'Observes elements without mutating ancestor size',
      js: 'const parent = document.getElementById("parent");\nconst child = document.getElementById("child");\nlet loopCount = 0;\nconst ro = new ResizeObserver((entries) => {\n  for (const entry of entries) {\n    if (entry.target === child && loopCount < 5) {\n      loopCount++;\n    }\n  }\n});\nro.observe(parent);\nro.observe(child);',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'parent.style.width = Math.round(entry.contentRect.width + 10) + "px";',
  },
  observe: async (ctx) => {
    await ctx.settle();
    await new Promise((resolve) => {
      ctx.win.requestAnimationFrame(() => {
        ctx.win.requestAnimationFrame(resolve);
      });
    });
    const win = ctx.win as unknown as { __errors?: string[] };
    const errors = win.__errors || [];
    const hasLoopError = errors.some((msg) => /ResizeObserver loop/i.test(msg));
    return {
      hasLoopError,
    };
  },
  expect: {
    'resize-observer-loop-error': {
      treatment: { hasLoopError: true },
      control: { hasLoopError: false },
    },
  },
  viewport: { width: 800, height: 600 },
});
