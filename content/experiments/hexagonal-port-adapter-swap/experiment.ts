import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'hexagonal-port-adapter-swap',
  title: 'Swapping driven adapters leaves pure domain logic unchanged',
  question: 'Does injecting a different port implementation alter the observable output without modifying the domain use case function?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    css: '#out { font-family: monospace; padding: 12px; }',
    js: `
function computeCartTotal(items, taxPort) {
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  return subtotal + taxPort.calculate(subtotal);
}
const items = [{ price: 100 }];
/*@variant*/
window.__cartResult = computeCartTotal(items, adapter);
`,
  },
  variants: {
    treatment: {
      label: 'Standard tax adapter (20%)',
      js: `const adapter = { calculate: (amount) => amount * 0.2 };`,
    },
    control: {
      label: 'Zero-tax in-memory fake adapter (0%)',
      js: `const adapter = { calculate: () => 0 };`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `const adapter = { calculate: (amount) => amount * 0.2 };`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const total = (ctx.win as unknown as { __cartResult: number }).__cartResult;
    return { total };
  },
  expect: {
    'swapped-adapter-changes-total': {
      treatment: { total: 120 },
      control: { total: 100 },
    },
  },
  viewport: { width: 640, height: 320 },
});
