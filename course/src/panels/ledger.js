// The ledger: one table row per event so far, the text form of what the stage draws. Rows of
// the current step are marked with a word, not only a colour. Each row opens the inspector.
// Rows are kept by event id between steps, so a focused row keeps its focus.

import { h, svg } from '../core/dom.js';
import { fmtInt } from '../core/format.js';

// The ledger's own names for the four actors.
const ACTOR_LABEL = new Map([['user', 'You'], ['harness', 'Harness'], ['model', 'Model'], ['tool', 'Tool']]);

// The same names and shapes as the sequence key, so a kind reads the same in both places.
const KIND_NAME = {
  user: 'Your message',
  model: 'Model reply',
  'tool-call': 'Tool call',
  'tool-result': 'Tool result',
  system: 'System',
  error: 'Error',
  transport: 'Request',
};

function kindMark(kind) {
  const c = 'seq-mark';
  let shape;
  switch (kind) {
    case 'user': shape = svg('circle', { class: c, cx: 7, cy: 7, r: 4.5 }); break;
    case 'model': shape = svg('path', { class: c, d: 'M7 1.5L12.5 7L7 12.5L1.5 7Z' }); break;
    case 'tool-call': shape = svg('rect', { class: c, x: 2.5, y: 2.5, width: 9, height: 9 }); break;
    case 'tool-result': shape = svg('rect', { class: c + ' hollow', x: 3.25, y: 3.25, width: 7.5, height: 7.5 }); break;
    case 'error': shape = svg('path', { class: c + ' cross', d: 'M2.5 2.5L11.5 11.5M11.5 2.5L2.5 11.5' }); break;
    case 'system': shape = svg('path', { class: c + ' hollow', d: 'M7 2.5L11.5 7L7 11.5L2.5 7Z' }); break;
    default: shape = svg('path', { class: c + ' bar', d: 'M7 2.5V11.5' }); break;
  }
  return svg('svg', { class: 'lg-mark', viewBox: '0 0 14 14', 'aria-hidden': 'true', focusable: 'false' }, shape);
}

// The rows of the ledger up to this step, each marked 'now' (this step) or 'past'.
export function ledgerView(snap) {
  const n = snap.index + 1;
  return (snap.ledger || []).map(row => ({ ...row, state: row.step === n ? 'now' : 'past' }));
}

function actor(id) {
  return id ? ACTOR_LABEL.get(id) || id : '—';
}

function signature(row) {
  return [row.n, row.step, row.from, row.to, row.kind, row.label, row.tokens].join('\u0000');
}

let ids = 0;

export function createLedger(el, { onSelect, controls = null } = {}) {
  const uid = `lg${++ids}`;
  const body = h('tbody');
  const root = h('section', { class: 'ledger', 'aria-labelledby': `${uid}-h`, tabindex: '-1', 'data-ledger': '' },
    h('h3', { id: `${uid}-h` }, 'Ledger'),
    // Focusable, so a keyboard user can reach columns that scroll out of view on narrow screens;
    // data-own-keys tells the stage to leave the arrow keys to it.
    h('div', { class: 'lg-scroll', tabindex: '0', role: 'region', 'aria-label': 'Ledger table', 'data-own-keys': '' },
      h('table', { class: 'lg' },
        h('caption', null, 'Every message and tool event so far, one row each: the text form of the drawing. '
          + 'Choose a row to inspect the event. Token counts are estimates at four characters per token.'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col', class: 'num' }, 'No.'),
          h('th', { scope: 'col' }, 'From'),
          h('th', { scope: 'col' }, 'To'),
          h('th', { scope: 'col' }, 'Kind'),
          h('th', { scope: 'col' }, 'What'),
          h('th', { scope: 'col', class: 'num' }, 'Tokens'))),
        body)));
  el.append(root);

  const rows = new Map();   // eventId -> { tr, button, sig }
  let selected = null;

  function build(row) {
    const button = h('button', {
      type: 'button', class: 'lg-open', 'aria-expanded': 'false', 'aria-controls': controls,
      onclick: () => { if (typeof onSelect === 'function') onSelect(row.eventId); },
    }, h('span', { class: 'vh' }, 'Inspect: '), row.label);
    const tokens = typeof row.tokens === 'number'
      ? fmtInt(row.tokens)
      : [h('span', { 'aria-hidden': 'true' }, '—'), h('span', { class: 'vh' }, 'not counted')];
    // A click anywhere in the row presses its own button. The handler belongs to this row, so
    // no layout can send the click to another; dragging to select text is not a click on it.
    const tr = h('tr', {
      class: `k-${row.kind}`, 'data-ledger-row': row.eventId, 'data-state': 'past',
      onclick: (e) => {
        if (button.contains(e.target)) return;
        const sel = typeof getSelection === 'function' ? getSelection() : null;
        if (sel && !sel.isCollapsed && tr.contains(sel.anchorNode)) return;
        button.click();
      },
    },
      h('td', { class: 'num' }, h('span', { class: 'lg-now' }, 'now'), h('span', { class: 'lg-n' }, fmtInt(row.n))),
      h('td', null, actor(row.from)),
      h('td', null, actor(row.to)),
      h('td', null, h('span', { class: 'lg-kind' }, kindMark(row.kind), KIND_NAME[row.kind] || row.kind)),
      h('td', { class: 'lg-what' }, button),
      h('td', { class: 'num' }, tokens));
    return { tr, button, sig: signature(row) };
  }

  function mark(entry, eventId) {
    const on = eventId === selected;
    entry.button.setAttribute('aria-expanded', String(on));
    entry.tr.toggleAttribute('data-selected', on);
  }

  function update(snap) {
    const view = ledgerView(snap);
    const keep = new Set(view.map(r => r.eventId));
    for (const [id, entry] of rows) {
      if (!keep.has(id)) {
        entry.tr.remove();
        rows.delete(id);
      }
    }
    view.forEach((row, i) => {
      let entry = rows.get(row.eventId);
      if (entry && entry.sig !== signature(row)) {
        entry.tr.remove();
        entry = null;
      }
      if (!entry) {
        entry = build(row);
        rows.set(row.eventId, entry);
        mark(entry, row.eventId);
      }
      entry.tr.setAttribute('data-state', row.state);
      if (body.children[i] !== entry.tr) body.insertBefore(entry.tr, body.children[i] || null);
    });
  }

  // Mark the row whose event the inspector shows; null marks none.
  function select(eventId) {
    selected = eventId || null;
    for (const [id, entry] of rows) mark(entry, id);
  }

  function destroy() {
    rows.clear();
    root.remove();
  }

  return { update, select, destroy };
}
