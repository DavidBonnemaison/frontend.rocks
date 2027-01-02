import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'resizeobserver-intermediate-frame',
  title: 'ResizeObserver Introduces an Intermediate Frame on Layout Update',
  question: 'Does updating child layout via a ResizeObserver callback render an intermediate frame where the parent has resized but the child layout has not yet updated?',
  kind: 'fixture',
  fixture: {
    html: `<div id="container" class="container">
  <div id="child" class="child">Child Content</div>
</div>`,
    css: `
.container {
  width: var(--parent-width, 300px);
  background: #f1f5f9;
  border: 1px solid #94a3b8;
  padding: 10px;
  box-sizing: border-box;
}
.child {
  height: 40px;
  background: #38bdf8;
  box-sizing: border-box;
}
.child.wide {
  background: #f43f5e;
}
`,
  },
  params: {
    targetWidth: {
      kind: 'range',
      label: 'Target Width',
      min: 400,
      max: 600,
      step: 50,
      default: 500,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'ResizeObserver callback updates child class',
      js: `
const container = document.getElementById('container');
const child = document.getElementById('child');

window.__snapshots = [];

const ro = new ResizeObserver((entries) => {
  for (const entry of entries) {
    if (entry.contentRect.width >= 400) {
      child.classList.add('wide');
    } else {
      child.classList.remove('wide');
    }
  }
});
ro.observe(container);

window.__triggerResize = () => {
  window.__snapshots = [];
  container.style.setProperty('--parent-width', '500px');
  // Immediately snapshot synchronous layout right after setting inline property
  window.__snapshots.push({
    parentWidth: container.getBoundingClientRect().width,
    isChildWide: child.classList.contains('wide'),
  });
};
`,
    },
    control: {
      label: 'Synchronous / pure styling updates child in same step',
      js: `
const container = document.getElementById('container');
const child = document.getElementById('child');

window.__snapshots = [];

window.__triggerResize = () => {
  window.__snapshots = [];
  container.style.setProperty('--parent-width', '500px');
  const w = container.getBoundingClientRect().width;
  if (w >= 400) {
    child.classList.add('wide');
  } else {
    child.classList.remove('wide');
  }
  window.__snapshots.push({
    parentWidth: container.getBoundingClientRect().width,
    isChildWide: child.classList.contains('wide'),
  });
};
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `ro.observe(container);`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const win = ctx.win as unknown as {
      __triggerResize: () => void;
      __snapshots: Array<{ parentWidth: number; isChildWide: boolean }>;
    };
    win.__triggerResize();
    const firstSnapshot = win.__snapshots[0];
    await ctx.settle();
    const childUpdatedAfterSettle =
      ctx.doc.getElementById('child')?.classList.contains('wide') ?? false;
    return {
      parentResizedImmediately: firstSnapshot ? firstSnapshot.parentWidth >= 400 : false,
      childUpdatedImmediately: firstSnapshot ? firstSnapshot.isChildWide : false,
      childUpdatedAfterSettle,
    };
  },
  expect: {
    'intermediate-lag-detected': {
      params: { targetWidth: 500 },
      treatment: {
        parentResizedImmediately: true,
        childUpdatedImmediately: false,
        childUpdatedAfterSettle: true,
      },
      control: {
        parentResizedImmediately: true,
        childUpdatedImmediately: true,
        childUpdatedAfterSettle: true,
      },
    },
  },
  viewport: { width: 800, height: 400 },
});
