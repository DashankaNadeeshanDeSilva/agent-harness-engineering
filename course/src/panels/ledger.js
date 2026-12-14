// The ledger, "What happened so far": one table row per event up to this step, the text form of
// the board. Rows of this step say so in words. A row's message button turns it over: a
// full-width row under it shows the back view (panels/inspector.js). Several may be open; each
// stays open across steps while its row exists, and a step back past it closes it. Escape in a
// back view closes it and focuses its button. Rows are kept by event id between steps, so a
// focused row keeps its focus.

import { h, svg, clear } from '../core/dom.js';
import { fmtInt } from '../core/format.js';
import { CODE, KIND_NAME, indexRun } from '../renderers/board.layout.js';
import { createBackView } from './inspector.js';

const ACTOR = { user: 'You', harness: 'Harness', model: 'Model', tool: 'Tool' };

// The rows of the ledger up to this step, each marked 'now' (this step) or 'past'.
export function ledgerView(snap) {
  const n = snap.index + 1;
  return (snap.ledger || []).map(row => ({ ...row, state: row.step === n ? 'now' : 'past' }));
}

// What one row's cells say. The window copy (kind 'transport') has no strip of its own: WIN.
export function ledgerCells(row) {
  const copy = row.kind === 'transport';
  return {
    n: row.n,
    from: ACTOR[row.from] || row.from || '',
    to: ACTOR[row.to] || row.to || '',
    code: copy ? 'WIN' : CODE[row.kind] || '',
    kind: copy ? 'window copy' : KIND_NAME[row.kind] || row.kind,
    message: row.label,
    tokens: typeof row.tokens === 'number' ? fmtInt(row.tokens) : '',
  };
}

function arrow() {
  return [
    svg('svg', { class: 'ld-arrow', viewBox: '0 0 16 10', 'aria-hidden': 'true', focusable: 'false' },
      svg('path', { d: 'M1 5h13M10 1.5 14 5l-4 3.5' })),
    h('span', { class: 'vh' }, ' to '),
  ];
}

function signature(row) {
  return [row.n, row.step, row.from, row.to, row.kind, row.label, row.tokens].join('\u0000');
}

let ids = 0;

export function createLedger(el, { run } = {}) {
  const uid = `ld${++ids}`;
  const body = h('tbody');
  const scroller = h('div', {
    class: 'ld-scroll', tabindex: '0', role: 'region', 'aria-labelledby': `${uid}-h`, 'data-own-keys': '',
  },
  h('table', { class: 'ld' },
    h('caption', { class: 'vh' }, 'Messages up to this step'),
    h('thead', null, h('tr', null,
      h('th', { scope: 'col', class: 'ld-n' }, '#'),
      h('th', { scope: 'col' }, 'From, to'),
      h('th', { scope: 'col' }, 'Kind'),
      h('th', { scope: 'col' }, 'Message'),
      h('th', { scope: 'col', class: 'ld-num' }, 'Tokens est.'))),
    body));
  const root = h('section', { class: 'ledger', 'aria-labelledby': `${uid}-h`, 'data-ledger': '' },
    h('h3', { id: `${uid}-h`, class: 'ld-title' }, 'What happened so far'),
    h('p', { class: 'ld-note' },
      'The text record of the board. Open a message to turn it over. Token counts are estimates at four characters per token.'),
    scroller);
  el.append(root);

  let ix = run ? indexRun(run) : null;
  const rows = new Map();    // eventId -> { row, tr, button, back, sig }

  function backId(id) {
    return `${uid}-${id}`;
  }

  function openRow(entry) {
    const event = ix && ix.events.get(entry.row.eventId);
    entry.back = h('tr', {
      class: 'ld-back', id: backId(entry.row.eventId), 'data-ledger-back': entry.row.eventId,
      onkeydown: (e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        closeRow(entry);
        entry.button.focus();
      },
    }, h('td', { colspan: '5' }, createBackView(ix, entry.row, event ? event.event : null)));
    entry.button.setAttribute('aria-expanded', 'true');
    body.insertBefore(entry.back, entry.tr.nextSibling);
  }

  function closeRow(entry) {
    if (entry.back) entry.back.remove();
    entry.back = null;
    entry.button.setAttribute('aria-expanded', 'false');
  }

  function build(row) {
    const c = ledgerCells(row);
    const entry = { row, sig: signature(row), back: null };
    entry.button = h('button', {
      type: 'button', class: 'ld-open', 'aria-expanded': 'false', 'aria-controls': backId(row.eventId),
      'data-ledger-open': row.eventId,
      onclick: () => { if (entry.back) closeRow(entry); else openRow(entry); },
    }, c.message);
    entry.tr = h('tr', { 'data-ledger-row': row.eventId },
      h('td', { class: 'ld-n' }, String(c.n), entry.now = h('span', { class: 'ld-now' })),
      h('td', { class: 'ld-ft' }, c.from, arrow(), c.to),
      h('td', { class: 'ld-kind' }, h('span', { class: 'ld-code', 'data-kind': row.kind }, c.code), ' ', c.kind),
      h('td', { class: 'ld-msg' }, entry.button),
      h('td', { class: 'ld-num' }, c.tokens));
    return entry;
  }

  function drop(id) {
    const entry = rows.get(id);
    closeRow(entry);
    entry.tr.remove();
    rows.delete(id);
  }

  function update(snap) {
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    const hadFocus = Boolean(active) && root.contains(active);
    const view = ledgerView(snap);
    const keep = new Map(view.map(r => [r.eventId, r]));
    for (const [id, entry] of [...rows]) {
      const next = keep.get(id);
      if (!next || signature(next) !== entry.sig) drop(id);
    }
    let at = body.firstChild;
    for (const row of view) {
      let entry = rows.get(row.eventId);
      if (!entry) {
        entry = build(row);
        rows.set(row.eventId, entry);
      }
      if (entry.tr.getAttribute('data-state') !== row.state) {
        entry.tr.setAttribute('data-state', row.state);
        clear(entry.now);
        if (row.state === 'now') entry.now.append('this step');
      }
      for (const node of entry.back ? [entry.tr, entry.back] : [entry.tr]) {
        if (node !== at) body.insertBefore(node, at);
        else at = at.nextSibling;
      }
    }
    // Focus in a row that is gone goes to the table's scroller, never to the page.
    if (hadFocus && !root.contains(document.activeElement)) scroller.focus();
  }

  function setRun(nextRun) {
    for (const id of [...rows.keys()]) drop(id);
    ix = nextRun ? indexRun(nextRun) : null;
  }

  function destroy() {
    rows.clear();
    root.remove();
  }

  return { update, setRun, destroy };
}
