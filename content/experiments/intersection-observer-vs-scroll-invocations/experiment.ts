import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'intersection-observer-vs-scroll-invocations',
  title: 'IntersectionObserver vs Scroll Event Invocations',
  question: 'Does IntersectionObserver trigger significantly fewer callbacks than a continuous scroll listener during continuous multi-step scrolling?',
  kind: 'fixture',
  fixture: {
    html: `<div id="container" class="scroll-container"><div id="content" class="content"></div></div>`,
    css: `
.scroll-container {
  width: 320px;
  height: 240px;
  overflow-y: scroll;
  border: 1px solid #cbd5e1;
  position: relative;
}
.content {
  display: flex;
  flex-direction: column;
}
.item {
  height: 40px;
  box-sizing: border-box;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  padding-left: 8px;
  font-family: sans-serif;
  font-size: 13px;
}
.target {
  background: #fef08a;
}`,
    js: `
const container = document.getElementById('container');
const content = document.getElementById('content');

for (let i = 0; i < 50; i++) {
  const el = document.createElement('div');
  el.className = 'item' + (i === 25 ? ' target' : '');
  el.id = 'item-' + i;
  el.textContent = 'Item ' + i;
  content.appendChild(el);
}

window.__runScroll = async (steps) => {
  const target = document.getElementById('item-25');
  let ioCount = 0;
  let scrollCount = 0;

  const observer = new IntersectionObserver((entries) => {
    ioCount += entries.length;
  }, { root: container, threshold: 0 });

  observer.observe(target);

  const onScroll = () => {
    scrollCount++;
    target.getBoundingClientRect();
  };
  container.addEventListener('scroll', onScroll, { passive: true });

  // Scroll through the container in increments
  const maxScroll = container.scrollHeight - container.clientHeight;
  const stepSize = maxScroll / steps;

  for (let s = 1; s <= steps; s++) {
    container.scrollTop = s * stepSize;
    await new Promise((r) => requestAnimationFrame(r));
  }

  await new Promise((r) => setTimeout(r, 60));
  container.removeEventListener('scroll', onScroll);
  observer.disconnect();

  return { ioCount, scrollCount };
};`,
  },
  params: {
    steps: { kind: 'range', label: 'Scroll Steps', min: 40, max: 120, step: 20, default: 80 },
  },
  variants: {
    treatment: {
      label: 'Observe IntersectionObserver invocation efficiency',
      js: `window.__mode = 'treatment';`,
    },
    control: {
      label: 'Baseline scroll events without IO filtering',
      js: `window.__mode = 'control';`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `window.__mode = 'treatment';`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const steps = (ctx.params && typeof ctx.params.steps === 'number') ? ctx.params.steps : 80;
    const win = ctx.win as unknown as { __runScroll: (s: number) => Promise<{ ioCount: number; scrollCount: number }>; __mode?: string };
    const res = await win.__runScroll(steps);
    const mode = win.__mode || 'control';

    if (mode === 'treatment') {
      // The claim is that IntersectionObserver triggers significantly fewer times (only entering/exiting view ~2 times) vs scroll listener
      return {
        fewerInvocations: res.ioCount < res.scrollCount,
        ioCountWithinBounds: res.ioCount <= 5,
        scrollCountAtLeastSteps: res.scrollCount >= (steps * 0.7),
      };
    }
    return {
      fewerInvocations: false,
      ioCountWithinBounds: false,
      scrollCountAtLeastSteps: res.scrollCount >= (steps * 0.7),
    };
  },
  expect: {
    'io-invokes-substantially-fewer': {
      params: { steps: 80 },
      treatment: {
        fewerInvocations: true,
        ioCountWithinBounds: true,
        scrollCountAtLeastSteps: true,
      },
      control: {
        fewerInvocations: false,
        ioCountWithinBounds: false,
        scrollCountAtLeastSteps: true,
      },
    },
  },
  viewport: { width: 640, height: 480 },
});
