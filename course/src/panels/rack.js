// The flat rack: the context window at one step as a plain list of strips, with no board
// around it. Compare runs shows two of these side by side. Each strip carries its printed
// code as well as its colour, so a kind is never shown by colour alone.

import { h } from '../core/dom.js';
import { fmtInt } from '../core/format.js';
import { CODE } from '../renderers/board.layout.js';

// The window's blocks in order, each with the code printed on its strip.
export function rackItems(snap) {
  return snap.window.blocks.map(b => ({ id: b.id, kind: b.kind, code: CODE[b.kind], label: b.label, tokens: b.tokens }));
}

export function createFlatRack(snap, { title, job }) {
  return h('section', { class: 'flat-rack', 'aria-label': title },
    h('div', { class: 'plate' },
      h('p', { class: 'plate-name' }, title),
      h('p', { class: 'plate-job' }, job),
      h('p', { class: 'rack-count' }, fmtInt(snap.window.total), ' tokens est.')),
    h('ol', { class: 'flat-rack-strips' }, ...rackItems(snap).map(item =>
      h('li', { class: 'flat-strip', 'data-rack-strip': item.id, 'data-kind': item.kind },
        h('span', { class: 'strip-code' }, item.code),
        h('span', { class: 'strip-label' }, item.label),
        h('span', { class: 'strip-tokens' }, fmtInt(item.tokens))))));
}
