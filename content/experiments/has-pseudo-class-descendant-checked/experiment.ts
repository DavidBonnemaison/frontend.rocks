import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'has-pseudo-class-descendant-checked',
  title: 'Parent styling via :has(input:checked) updates immediately',
  question: 'Does styling a parent element via :has(input:checked) update immediately when the descendant checkbox state changes?',
  kind: 'fixture',
  fixture: {
    html: `<div id="parent" class="card">
  <label>
    <input type="checkbox" id="toggle-checkbox">
    Subscribe to updates
  </label>
</div>`,
    css: `
.card {
  padding: 16px;
  background-color: #f1f5f9;
  border: 2px solid #cbd5e1;
  border-radius: 8px;
  transition: none;
}
`,
    js: `
const checkbox = document.getElementById('toggle-checkbox');
checkbox.checked = Boolean(window.__params.checked);
`
  },
  params: {
    checked: { kind: 'toggle', label: 'Checkbox checked', default: true },
  },
  variants: {
    treatment: {
      label: 'Parent selector using :has(input:checked)',
      css: `.card:has(#toggle-checkbox:checked) { border-color: rgb(37, 99, 235); background-color: rgb(219, 234, 254); }`,
    },
    control: {
      label: 'Parent without :has() selector',
      css: `/* no :has() rule applied */`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `.card:has(#toggle-checkbox:checked) { border-color: rgb(37, 99, 235); background-color: rgb(219, 234, 254); }`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const parent = ctx.doc.getElementById('parent');
    const checkbox = ctx.doc.getElementById('toggle-checkbox') as HTMLInputElement | null;
    if (!parent || !checkbox) throw new Error('Missing elements');

    // Verify state alignment and read computed styles immediately
    checkbox.checked = Boolean(ctx.params.checked);
    const style = ctx.win.getComputedStyle(parent);
    return {
      borderColor: style.borderColor,
      backgroundColor: style.backgroundColor,
    };
  },
  expect: {
    'has-checked-active': {
      params: { checked: true },
      treatment: {
        borderColor: 'rgb(37, 99, 235)',
        backgroundColor: 'rgb(219, 234, 254)',
      },
      control: {
        borderColor: 'rgb(203, 213, 225)',
        backgroundColor: 'rgb(241, 245, 249)',
      },
    },
    'has-checked-inactive': {
      params: { checked: false },
      treatment: {
        borderColor: 'rgb(203, 213, 225)',
        backgroundColor: 'rgb(241, 245, 249)',
      },
      control: {
        borderColor: 'rgb(203, 213, 225)',
        backgroundColor: 'rgb(241, 245, 249)',
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
