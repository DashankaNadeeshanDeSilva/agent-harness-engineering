// The back view: a ledger row turned over. The kind band with its printed code, the event's
// fields and text (eventDetail), then a tab row of formats. The first tab, "Neutral format",
// shows the event as the course's own JSON with a plain note beside each field. Event data is
// set as text, never as markup.

import { h } from '../core/dom.js';
import { CODE, eventDetail } from '../renderers/board.layout.js';
import { jsonLines } from './json-lines.js';
import { FIELD_NOTES } from './field-notes.js';

// One tab per format. Provider dialects come later, after this one, in alphabetical order by
// name, each with its own lines(event).
const FORMATS = [
  { id: 'neutral', label: 'Neutral format', lines: event => jsonLines(event, FIELD_NOTES[event.type] || {}) },
];

let ids = 0;

function linesOf(format, event) {
  return h('ol', { class: 'nf' }, format.lines(event).map((line) => {
    const li = h('li', { class: line.note ? 'nf-l has-note' : 'nf-l' },
      h('code', { class: 'nf-t' }, line.text),
      line.note ? h('span', { class: 'nf-n' }, h('span', { class: 'vh' }, 'Note: '), line.note) : null);
    li.style.setProperty('--d', String(line.depth));
    return li;
  }));
}

export function createBackView(ix, row, event) {
  const uid = `bv${++ids}`;
  const detail = eventDetail(ix, row);
  const code = row.kind === 'transport' ? 'WIN' : CODE[row.kind] || '';
  const format = FORMATS[0];
  const tabs = FORMATS.map(f => h('button', {
    type: 'button', role: 'tab', id: `${uid}-t-${f.id}`, class: 'bv-tab', 'data-format': f.id,
    'aria-controls': `${uid}-p`, 'aria-selected': String(f === format), tabindex: f === format ? '0' : '-1',
  }, f.label));
  return h('div', { class: 'bv', 'data-kind': row.kind },
    h('span', { class: 'bv-band' }, h('span', { class: 'bv-code' }, code)),
    h('div', { class: 'bv-body' },
      h('dl', { class: 'bv-fields' },
        detail.fields.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))),
      detail.text ? h('p', { class: 'bv-text' }, detail.text) : null,
      event ? [
        h('div', { class: 'bv-tabs', role: 'tablist', 'aria-label': 'Format' }, tabs),
        h('div', {
          role: 'tabpanel', id: `${uid}-p`, class: 'bv-panel', tabindex: '0',
          'aria-labelledby': `${uid}-t-${format.id}`,
        }, linesOf(format, event)),
      ] : null));
}
