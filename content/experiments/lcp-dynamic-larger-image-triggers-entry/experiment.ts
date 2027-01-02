import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'lcp-dynamic-larger-image-triggers-entry',
  title: 'Dynamic Larger Image Triggers Additional LCP Entry',
  question: 'Does dynamically inserting an image with a larger visible area trigger an additional largest-contentful-paint entry in PerformanceObserver?',
  kind: 'fixture',
  fixture: {
    html: `<div id="container"><img id="initial-img" src="data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22100%22%20height%3D%22100%22%3E%3Crect%20width%3D%22100%22%20height%3D%22100%22%20fill%3D%22blue%22%2F%3E%3C%2Fsvg%3E" width="100" height="100" /></div>`,
    css: `* { margin: 0; padding: 0; } #container { display: flex; flex-direction: column; }`,
    js: `
window.__lcpEntries = [];
try {
  const po = new PerformanceObserver((entryList) => {
    for (const entry of entryList.getEntries()) {
      window.__lcpEntries.push({
        size: entry.size,
        elementId: entry.element ? entry.element.id : null
      });
    }
  });
  po.observe({ type: 'largest-contentful-paint', buffered: true });
} catch (e) {}

window.__insertImage = () => {
  /*@variant*/
};
`,
  },
  variants: {
    treatment: {
      label: 'Insert 800x600 image',
      js: `const img = document.createElement('img');
img.id = 'larger-img';
img.src = 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22800%22%20height%3D%22600%22%3E%3Crect%20width%3D%22800%22%20height%3D%22600%22%20fill%3D%22red%22%2F%3E%3C%2Fsvg%3E';
img.width = 800;
img.height = 600;
document.getElementById('container').appendChild(img);`,
    },
    control: {
      label: 'Insert 50x50 image',
      js: `const img = document.createElement('img');
img.id = 'smaller-img';
img.src = 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2250%22%20height%3D%2250%22%3E%3Crect%20width%3D%2250%22%20height%3D%2250%22%20fill%3D%22green%22%2F%3E%3C%2Fsvg%3E';
img.width = 50;
img.height = 50;
document.getElementById('container').appendChild(img);`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `document.getElementById('container').appendChild(img);`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const win = ctx.win as unknown as {
      __insertImage: () => void;
      __lcpEntries: Array<{ size: number; elementId: string | null }>;
    };
    win.__insertImage();
    await ctx.settle();
    const last = win.__lcpEntries[win.__lcpEntries.length - 1];
    return {
      updatedToLarger: last?.elementId === 'larger-img',
    };
  },
  expect: {
    'lcp-updated-on-larger-image': {
      treatment: { updatedToLarger: true },
      control: { updatedToLarger: false },
    },
  },
  viewport: { width: 1280, height: 800 },
});
