// The inspector: the event behind a ledger row, as JSON in the course's own neutral format,
// with a plain note beside each field. A labelled region, not a modal: it does not trap focus.
// Escape or Close hides it and calls onClose, so the stage can return focus to the row.
// Event data is set as text, never as markup.

import { h, clear } from '../core/dom.js';
import { jsonLines } from './json-lines.js';
import { FIELD_NOTES } from './field-notes.js';

// One tab per format. The second plan adds provider dialects after this one, in alphabetical
// order by name, each with its own lines(event).
const FORMATS = [
  { id: 'neutral', label: 'Neutral format', lines: event => jsonLines(event, FIELD_NOTES[event.type] || {}) },
];

let ids = 0;

export function createInspector(el, { onClose } = {}) {
  const uid = `insp${++ids}`;
  let current = null;
  let format = FORMATS[0];

  const title = h('h3', { id: `${uid}-h`, class: 'insp-title' });
  const close = h('button', { type: 'button', class: 'sbtn quiet insp-close', onclick: () => closeByLearner() },
    'Close', h('kbd', { 'aria-hidden': 'true' }, 'Esc'));
  const tabs = FORMATS.map(f => h('button', {
    type: 'button', role: 'tab', id: `${uid}-t-${f.id}`, class: 'insp-tab',
    'aria-controls': `${uid}-p`, 'data-format': f.id,
    onclick: () => choose(f),
  }, f.label));
  const lines = h('ol', { class: 'jl' });
  const panel = h('div', { role: 'tabpanel', id: `${uid}-p`, class: 'insp-panel', tabindex: '0' }, lines);
  const section = h('section', {
    id: uid, class: 'insp', role: 'region', 'aria-labelledby': `${uid}-h`, tabindex: '-1',
    hidden: true, 'data-inspector': '', onkeydown: onKey,
  },
  h('div', { class: 'insp-head' }, title, close),
  h('div', { class: 'insp-tabs', role: 'tablist', 'aria-label': 'Format' }, tabs),
  panel);
  const empty = h('p', { class: 'insp-empty' },
    'Choose a row in the ledger to see the event behind it, with a note on each field.');
  const root = h('div', { class: 'insp-host' }, empty, section);
  el.append(root);

  function draw() {
    tabs.forEach((tab, i) => {
      const on = FORMATS[i] === format;
      tab.setAttribute('aria-selected', String(on));
      tab.setAttribute('tabindex', on ? '0' : '-1');
    });
    panel.setAttribute('aria-labelledby', `${uid}-t-${format.id}`);
    clear(lines).append(...format.lines(current).map((line) => {
      const li = h('li', { class: line.note ? 'jl-l has-note' : 'jl-l', 'data-path': line.path },
        h('code', { class: 'jl-t' }, line.text),
        line.note ? h('span', { class: 'jl-n' }, h('span', { class: 'vh' }, 'Note: '), line.note) : null);
      li.style.setProperty('--d', String(line.depth));
      return li;
    }));
  }

  function choose(f) {
    format = f;
    if (current) draw();
  }

  function show(event) {
    current = event;
    clear(title).append(h('span', { class: 'insp-k' }, 'Event type '), h('code', null, event.type));
    draw();
    panel.scrollTop = 0;
    section.hidden = false;
    empty.hidden = true;
  }

  function hide() {
    current = null;
    section.hidden = true;
    empty.hidden = false;
    clear(lines);
  }

  function closeByLearner() {
    hide();
    if (typeof onClose === 'function') onClose();
  }

  function onKey(e) {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    closeByLearner();
  }

  function focus() {
    section.focus();
  }

  function open() {
    return current !== null;
  }

  function contains(node) {
    return Boolean(node) && section.contains(node);
  }

  function destroy() {
    root.remove();
  }

  return { show, hide, focus, open, contains, destroy, id: uid };
}
