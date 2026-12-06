import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'runtime-validation-catches-json-type-drift',
  title: 'Boundary parser rejects drifted JSON before arithmetic runs',
  question:
    'Does a runtime boundary parser reject drifted JSON fields explicitly while unchecked JSON.parse propagates string concatenation or NaN?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    js: `
window.__run = (payloadKind) => {
  const rawJson =
    payloadKind === 'string-price'
      ? '{"id":"sku-1","price":"100"}'
      : '{"id":"sku-1"}';
  const raw = JSON.parse(rawJson);
  const parsed = window.__parseOrder(raw);
  if (!parsed.ok) {
    document.getElementById('out').textContent = parsed.error;
    return {
      rejected: true,
      errorName: parsed.error,
      totalRepr: 'none',
      isNaN: false,
    };
  }
  const total = parsed.data.price + 5;
  document.getElementById('out').textContent = String(total);
  return {
    rejected: false,
    errorName: 'none',
    totalRepr: String(total),
    isNaN: typeof total === 'number' && Number.isNaN(total),
  };
};`,
  },
  params: {
    payloadKind: {
      kind: 'select',
      label: 'Drifted JSON payload',
      options: ['string-price', 'missing-price'],
      default: 'string-price',
    },
  },
  variants: {
    treatment: {
      label: 'Runtime boundary parser checks field types',
      js: `
window.__parseOrder = (val) => {
  const hasValidPrice = typeof val.price === 'number' && Number.isFinite(val.price);
  if (typeof val !== 'object' || val === null || typeof val.id !== 'string' || !hasValidPrice) {
    return { ok: false, error: 'ValidationError' };
  }
  return { ok: true, data: val };
};`,
    },
    control: {
      label: 'Unchecked JSON.parse passes raw object through',
      js: `
window.__parseOrder = (val) => ({ ok: true, data: val });`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: ' || !hasValidPrice',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const payloadKind =
      ctx.params.payloadKind === 'missing-price' ? 'missing-price' : 'string-price';
    const runner = (
      ctx.win as unknown as {
        __run: (kind: string) => {
          rejected: boolean;
          errorName: string;
          totalRepr: string;
          isNaN: boolean;
        };
      }
    ).__run;
    return runner(payloadKind);
  },
  expect: {
    'string-price-drift': {
      params: { payloadKind: 'string-price' },
      treatment: {
        rejected: true,
        errorName: 'ValidationError',
        totalRepr: 'none',
        isNaN: false,
      },
      control: {
        rejected: false,
        errorName: 'none',
        totalRepr: '1005',
        isNaN: false,
      },
    },
    'missing-price-drift': {
      params: { payloadKind: 'missing-price' },
      treatment: {
        rejected: true,
        errorName: 'ValidationError',
        totalRepr: 'none',
        isNaN: false,
      },
      control: {
        rejected: false,
        errorName: 'none',
        totalRepr: 'NaN',
        isNaN: true,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
