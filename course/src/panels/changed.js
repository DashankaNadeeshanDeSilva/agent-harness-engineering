// The what-changed list: the step's own lines, or the ones the Run compiler wrote
// ("+ added", "− removed", "~ before → after"). The leading sign becomes a mark.

import { h, clear } from '../core/dom.js';

const OPS = { '+': ['add', 'Added: '], '−': ['remove', 'Removed: '], '~': ['change', 'Changed: '] };

function line(text) {
  const op = OPS[text.charAt(0)];
  if (!op || text.charAt(1) !== ' ') return h('li', null, text);
  return h('li', { 'data-op': op[0] },
    h('span', { class: 'op', 'aria-hidden': 'true' }, text.charAt(0)),
    h('span', { class: 'vh' }, op[1]),
    text.slice(2));
}

export function createChanged(el) {
  const list = h('ul', { class: 'chg-list' });
  const root = h('section', { class: 'changed', 'aria-label': 'What changed in this step' },
    h('h3', null, 'What changed'), list);
  el.append(root);

  function update(snap) {
    const lines = Array.isArray(snap.changed) ? snap.changed : [];
    clear(list).append(...(lines.length ? lines.map(line) : [h('li', { class: 'none' }, 'Nothing changed in this step.')]));
  }

  function destroy() {
    root.remove();
  }

  return { update, destroy };
}
