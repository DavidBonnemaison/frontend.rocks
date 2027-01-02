import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'layout-shift-margin-vs-transform',
  title: 'Margin shift vs transform translation layout shifts',
  question: 'Does altering margin-top trigger layout-shift PerformanceObserver entries for subsequent siblings whereas transform translateY does not?',
  kind: 'fixture',
  fixture: {
    html: `<div id="box1" class="box">Box 1</div><div id="box2" class="box">Box 2</div>`,
    css: `
* { box-sizing: border-box; margin: 0; padding: 0; }
body { padding: 20px; font-family: sans-serif; }
.box {
  width: 300px;
  height: 80px;
  background: #cbd5e1;
  margin-bottom: 20px;
}
#box2 {
  background: #94a3b8;
}
`,
    js: `
window.__shifts = [];
try {
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) {
        window.__shifts.push(entry.value);
      }
    }
  });
  observer.observe({ type: 'layout-shift', buffered: true });
} catch (e) {}
window.__triggerShift = () => {
  /*@variant*/
};
`,
  },
  variants: {
    treatment: {
      label: 'Modify margin-top (geometry shift)',
      js: `const b1 = document.getElementById('box1'); b1.style.marginTop = '120px';`,
    },
    control: {
      label: 'Modify transform translateY (composite only)',
      js: `const b1 = document.getElementById('box1'); b1.style.transform = 'translateY(120px)';`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `b1.style.marginTop = '120px';`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const win = ctx.win as unknown as { __triggerShift: () => void; __shifts: number[] };
    win.__triggerShift();
    await ctx.settle();
    const shifts = win.__shifts || [];
    const totalShift = shifts.reduce((acc, val) => acc + val, 0);
    return {
      hasShift: shifts.length > 0 && totalShift > 0,
    };
  },
  expect: {
    'geometry-emits-layout-shift': {
      treatment: { hasShift: true },
      control: { hasShift: false },
    },
  },
  viewport: { width: 800, height: 600 },
});
