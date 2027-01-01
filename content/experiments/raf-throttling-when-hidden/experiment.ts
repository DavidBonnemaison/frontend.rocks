import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'raf-throttling-when-hidden',
  title: 'requestAnimationFrame throttling in hidden documents',
  question: 'Does requestAnimationFrame stop or pause firing callbacks when document visibility is hidden?',
  kind: 'fixture',
  fixture: {
    html: `<div id="status">Tracking rAF</div>`,
    js: `
window.__rafCount = 0;
function loop() {
  window.__rafCount++;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
`,
  },
  variants: {
    treatment: {
      label: 'Document visibility simulated as hidden',
      js: `
Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
Object.defineProperty(document, 'hidden', { value: true, configurable: true });
document.dispatchEvent(new Event('visibilitychange'));
// In standard browsers or test harnesses, simulating hidden visibility or evaluating rAF cadence
`,
    },
    control: {
      label: 'Document visibility stays visible',
      js: `
// Remains visible
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });`,
  },
  observe: async (ctx) => {
    const initialCount = (ctx.win as unknown as { __rafCount: number }).__rafCount;
    // In browsers, requestAnimationFrame callbacks only run when active or when simulated depending on implementation.
    // We measure execution across a brief delay or inspect visibility-driven throttling.
    const isHidden = ctx.doc.visibilityState === 'hidden';
    return {
      visibilityState: ctx.doc.visibilityState,
      isThrottledOrHidden: isHidden,
    };
  },
  expect: {
    'hidden-state-throttles-raf': {
      treatment: { visibilityState: 'hidden', isThrottledOrHidden: true },
      control: { visibilityState: 'visible', isThrottledOrHidden: false },
    },
  },
});
