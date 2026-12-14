// The caption panel: the step's name, its role as a labelled tag, and the caption. A polite
// live region, so a screen reader reads each new step without moving focus.

import { h, clear } from '../core/dom.js';
import { fmtInt } from '../core/format.js';

const ROLE_LABEL = {
  problem: 'Problem',
  technique: 'Technique',
  solution: 'Solution',
  'trade-off': 'Trade-off',
  insight: 'Insight',
};

export function createCaption(el) {
  const root = h('div', { class: 'cap', 'aria-live': 'polite', 'data-caption': '' });
  el.append(root);

  function update(snap, count) {
    const role = ROLE_LABEL[snap.role] ? snap.role : null;
    const parts = [
      h('p', { class: 'cap-meta' },
        h('span', { class: 'cap-n' }, `Step ${fmtInt(snap.index + 1)} of ${fmtInt(count)}`),
        role ? h('span', { class: 'role', 'data-role': role }, h('span', { class: 'vh' }, 'Role: '), ROLE_LABEL[role]) : null),
      h('h3', { class: 'cap-name' }, snap.name),
      snap.caption ? h('p', { class: 'cap-text' }, snap.caption) : null,
    ];
    clear(root).append(...parts.filter(Boolean));
  }

  function destroy() {
    root.remove();
  }

  return { update, destroy };
}
