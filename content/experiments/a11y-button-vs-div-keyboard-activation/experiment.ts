import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'a11y-button-vs-div-keyboard-activation',
  title: 'Native <button> has tabIndex 0 and honors disabled; <div> does not',
  question:
    'Does a native <button> expose tabIndex 0 and suppress click events when disabled, whereas a <div class="btn"> has tabIndex -1 and ignores disabled?',
  kind: 'fixture',
  fixture: {
    html: '<div id="wrap"></div>',
    css: 'body { margin: 16px; } .btn, button { display: inline-block; padding: 6px 12px; border: 1px solid #1e293b; border-radius: 4px; cursor: pointer; }',
    js: `
const wrap = document.getElementById('wrap');
let tag = 'div';
/*@variant*/
const ctrl = document.createElement(tag);
ctrl.id = 'ctrl';
ctrl.className = 'btn';
ctrl.textContent = 'Submit order';
wrap.appendChild(ctrl);`,
  },
  params: {
    disabled: {
      kind: 'toggle',
      label: 'Apply disabled attribute',
      default: false,
    },
  },
  variants: {
    treatment: {
      label: 'Native <button> control',
      js: `tag = 'button';`,
    },
    control: {
      label: 'Styled <div class="btn"> element',
      js: `tag = 'div';`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `tag = 'button';`,
  },
  observe: (ctx) => {
    const ctrl = ctx.doc.getElementById('ctrl') as HTMLElement | null;
    if (!ctrl) throw new Error('missing control element');
    if (ctx.params.disabled === true) {
      ctrl.setAttribute('disabled', '');
    }
    const tabIndex = ctrl.tabIndex;
    const disabledProp = 'disabled' in ctrl ? Boolean((ctrl as HTMLButtonElement).disabled) : false;
    let clickFired = false;
    ctrl.addEventListener('click', () => {
      clickFired = true;
    }, { once: true });
    ctrl.click();
    return {
      tagName: ctrl.tagName,
      tabIndex,
      disabledProp,
      clickFired,
    };
  },
  expect: {
    'enabled-control': {
      params: { disabled: false },
      treatment: {
        tagName: 'BUTTON',
        tabIndex: 0,
        disabledProp: false,
        clickFired: true,
      },
      control: {
        tagName: 'DIV',
        tabIndex: -1,
        disabledProp: false,
        clickFired: true,
      },
    },
    'disabled-control': {
      params: { disabled: true },
      treatment: {
        tagName: 'BUTTON',
        tabIndex: 0,
        disabledProp: true,
        clickFired: false,
      },
      control: {
        tagName: 'DIV',
        tabIndex: -1,
        disabledProp: false,
        clickFired: true,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
