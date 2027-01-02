import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'hydration-table-inserts-implicit-tbody',
  title: 'HTML table parsing inserts implicit <tbody> while DOM API leaves <tr>',
  question:
    'Does HTML parsing insert an implicit <tbody> around <tr> while createElement plus appendChild leaves <tr> as first child?',
  kind: 'fixture',
  fixture: {
    html: '<div id="host"></div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = () => {
  const host = document.getElementById('host');
  host.innerHTML = '';
  let table;
  if (window.__useHtmlParser) {
    host.innerHTML = '<table><tr><td>A</td></tr></table>';
    table = host.firstElementChild;
  } else {
    table = document.createElement('table');
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.textContent = 'A';
    tr.appendChild(td);
    table.appendChild(tr);
    host.appendChild(table);
  }
  const firstChild = table ? table.firstElementChild : null;
  const row = table ? table.querySelector('tr') : null;
  return {
    firstChildTag: firstChild ? firstChild.tagName : null,
    hasImplicitTbody: Boolean(firstChild && firstChild.tagName === 'TBODY'),
    rowParentTag: row && row.parentElement ? row.parentElement.tagName : null,
  };
};
`,
  },
  variants: {
    treatment: {
      label: 'HTML parser via innerHTML inserts implicit <tbody>',
      js: 'window.__useHtmlParser = true;',
    },
    control: {
      label: 'Direct DOM API appendChild leaves <tr> under <table>',
      js: 'window.__useHtmlParser = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useHtmlParser = true;',
  },
  observe: async (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __run: () => {
          firstChildTag: string | null;
          hasImplicitTbody: boolean;
          rowParentTag: string | null;
        };
      }
    ).__run;
    return runner();
  },
  expect: {
    'implicit-tbody-vs-dom-api': {
      treatment: {
        firstChildTag: 'TBODY',
        hasImplicitTbody: true,
        rowParentTag: 'TBODY',
      },
      control: {
        firstChildTag: 'TR',
        hasImplicitTbody: false,
        rowParentTag: 'TABLE',
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
