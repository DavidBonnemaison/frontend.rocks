import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'render-tree-display-contents-omits-self-box',
  title: 'display: contents omits wrapper box so children join parent grid',
  question:
    'Does display: contents produce zero client rects on the wrapper while placing its children directly into the parent grid?',
  kind: 'fixture',
  fixture: {
    html: '<div id="grid"><div id="wrapper"><div id="child-a">A</div><div id="child-b">B</div></div><div id="peer">C</div></div>',
    css: '#grid { display: grid; grid-template-columns: repeat(3, var(--trackWidth)); } #child-a, #child-b, #peer { height: 40px; background: #3b82f6; } #wrapper { background: #f59e0b; }',
    js: `
window.__measureGrid = () => {
  const wrapper = document.getElementById('wrapper');
  const childA = document.getElementById('child-a');
  const childB = document.getElementById('child-b');
  const peer = document.getElementById('peer');
  const wRect = wrapper.getBoundingClientRect();
  const aRect = childA.getBoundingClientRect();
  const bRect = childB.getBoundingClientRect();
  const pRect = peer.getBoundingClientRect();
  return {
    wrapperClientRects: wrapper.getClientRects().length,
    wrapperWidth: Math.round(wRect.width),
    childALeft: Math.round(aRect.left),
    childBLeft: Math.round(bRect.left),
    childBTop: Math.round(bRect.top),
    peerLeft: Math.round(pRect.left),
  };
};
`,
  },
  params: {
    trackWidth: {
      kind: 'range',
      label: 'Grid Track Width',
      min: 80,
      max: 160,
      step: 40,
      default: 80,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'Wrapper uses display: contents',
      css: '#wrapper { display: contents; }',
    },
    control: {
      label: 'Wrapper uses display: block',
      css: '#wrapper { display: block; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'display: contents;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const measure = (
      ctx.win as unknown as {
        __measureGrid: () => {
          wrapperClientRects: number;
          wrapperWidth: number;
          childALeft: number;
          childBLeft: number;
          childBTop: number;
          peerLeft: number;
        };
      }
    ).__measureGrid;
    return measure();
  },
  expect: {
    'track-80': {
      params: { trackWidth: 80 },
      treatment: {
        wrapperClientRects: 0,
        wrapperWidth: 0,
        childALeft: 0,
        childBLeft: 80,
        childBTop: 0,
        peerLeft: 160,
      },
      control: {
        wrapperClientRects: 1,
        wrapperWidth: 80,
        childALeft: 0,
        childBLeft: 0,
        childBTop: 40,
        peerLeft: 80,
      },
    },
    'track-120': {
      params: { trackWidth: 120 },
      treatment: {
        wrapperClientRects: 0,
        wrapperWidth: 0,
        childALeft: 0,
        childBLeft: 120,
        childBTop: 0,
        peerLeft: 240,
      },
      control: {
        wrapperClientRects: 1,
        wrapperWidth: 120,
        childALeft: 0,
        childBLeft: 0,
        childBTop: 40,
        peerLeft: 120,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
