// The caption: "4 / 9", the step's name, its role as a drawn shape and a word, and the
// caption text. A polite live region, so a screen reader reads each new step without moving
// focus. The shape repeats the word, so the role never rests on shape or colour alone.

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
  const root = h('div', { class: 'caption', 'aria-live': 'polite', 'aria-atomic': 'true', 'data-caption': '' });
  el.append(root);

  function update(snap, count) {
    const role = Object.hasOwn(ROLE_LABEL, snap.role) ? snap.role : null;
    clear(root).append(
      h('div', { class: 'cap-top' },
        h('span', { class: 'cap-n' }, `${fmtInt(snap.index + 1)} / ${fmtInt(count)}`),
        h('h3', { class: 'cap-name' }, snap.name),
        role ? h('span', { class: 'role-tag' },
          h('span', { class: 'rs', 'data-role': role, 'aria-hidden': 'true' }), ROLE_LABEL[role]) : null),
      snap.caption ? h('p', { class: 'cap-text' }, snap.caption) : null);
  }

  function destroy() {
    root.remove();
  }

  return { update, destroy };
}
