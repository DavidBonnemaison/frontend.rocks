import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'scroll-progress-animation-scrub',
  title: 'Scroll progress ratio maps linearly to paused Web Animation currentTime',
  question:
    'Does mapping scrollTop / (scrollHeight - clientHeight) to a paused animation currentTime yield 0.5 opacity at midpoint versus 0 at scrollTop 0?',
  kind: 'fixture',
  fixture: {
    html: `<div id="scroller" style="height: 100px; width: 200px; overflow-y: scroll;"><div style="height: 300px; width: 100%;"></div></div><div id="target" style="width: 100px; height: 40px;"></div>`,
    js: `
window.__run = () => {
  const scroller = document.getElementById('scroller');
  const target = document.getElementById('target');
  const anim = target.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1000, fill: 'both' });
  anim.pause();
  /*@variant*/
  const maxScroll = scroller.scrollHeight - scroller.clientHeight;
  const progress = maxScroll > 0 ? scroller.scrollTop / maxScroll : 0;
  anim.currentTime = progress * 1000;
  const opacity = Number(parseFloat(getComputedStyle(target).opacity).toFixed(2));
  return {
    progress: Number(progress.toFixed(2)),
    currentTime: Number(Number(anim.currentTime).toFixed(0)),
    opacity,
  };
};`,
  },
  variants: {
    treatment: {
      label: 'Scroll container halfway down (scrollTop: 100)',
      js: `scroller.scrollTop = 100;`,
    },
    control: {
      label: 'Scroll container at top (scrollTop: 0)',
      js: `scroller.scrollTop = 0;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'scroller.scrollTop = 100;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const runner = (
      ctx.win as unknown as {
        __run: () => { progress: number; currentTime: number; opacity: number };
      }
    ).__run;
    return runner();
  },
  expect: {
    'scroll-progress-midpoint': {
      treatment: {
        progress: 0.5,
        currentTime: 500,
        opacity: 0.5,
      },
      control: {
        progress: 0,
        currentTime: 0,
        opacity: 0,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
