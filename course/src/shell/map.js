// The course map on the home view: the strip board. One section per part, one bay per
// module, one strip per lesson, all from homeModel. A strip's state is drawn and also said in
// words: stamped PASSED, lifted with "Current lesson", written stock, or blank stock, and each
// state is said once. Written lessons are links. The current module's bay carries the solid
// ink plate.

import { h, svg } from '../core/dom.js';
import { fmtInt } from '../core/format.js';

export const TIER_LABEL = { core: 'Core', depth: 'Depth', specialist: 'Specialist' };

const STATUS = { written: 'written', blank: 'not written yet' };

export function tierMark(tier, { label = true } = {}) {
  const name = TIER_LABEL[tier] || tier;
  return h('span', { class: 'tier', 'data-tier': tier },
    h('span', { class: 'tm', 'aria-hidden': 'true' }),
    label ? name : h('span', { class: 'vh' }, `, ${name}`));
}

export function plural(n, one, many) {
  return `${fmtInt(n)} ${n === 1 ? one : many}`;
}

function strip(l) {
  const kids = [
    h('span', { class: 'ms-band' }, h('span', { class: 'ms-id' }, l.id)),
    h('span', { class: 'ms-title' }, l.title),
    h('span', { class: 'ms-meta' },
      l.minutes ? h('span', null, `${fmtInt(l.minutes)} min`) : null,
      tierMark(l.tier, { label: false })),
    // The stamp and the tag are the state's words; the other states say theirs unseen.
    l.state === 'passed' ? h('span', { class: 'stamp' }, h('span', { class: 'vh' }, ', '), 'Passed') : null,
    l.state === 'current' ? h('span', { class: 'here' }, h('span', { class: 'vh' }, ', '), 'Current lesson') : null,
    l.state === 'written' || l.state === 'blank' ? h('span', { class: 'vh' }, `, ${STATUS[l.state]}`) : null,
  ];
  const face = l.available && l.slug
    ? h('a', { class: 'ms-face', href: `#${l.slug}` }, kids)
    : h('span', { class: 'ms-face' }, kids);
  return h('li', { class: 'ms', 'data-map-strip': l.id, 'data-state': l.state, 'data-tier': l.tier }, face);
}

// A heading that folds its section below 620 px (CSS hides what it controls when the host
// lacks data-open). Wide screens show the plain label (.fold-t); narrow ones the button, a
// real button with aria-expanded. `open` is where it starts (homeModel's mod.open); `folds`
// keeps the learner's own choices across redraws (key -> open). `label` makes fresh nodes,
// since the label appears twice; `extra` goes in the button only (the list's counts).
export function foldHeading(host, { key, open, folds, controls, label, extra = null }) {
  let isOpen = folds.has(key) ? folds.get(key) : Boolean(open);
  host.toggleAttribute('data-open', isOpen);
  const button = h('button', {
    class: 'fold', type: 'button', 'aria-expanded': String(isOpen), 'aria-controls': controls,
    onclick: () => {
      isOpen = !isOpen;
      folds.set(key, isOpen);
      button.setAttribute('aria-expanded', String(isOpen));
      host.toggleAttribute('data-open', isOpen);
    },
  }, svg('svg', { class: 'fold-chev', viewBox: '0 0 12 12', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d: 'M4 2.5 7.5 6 4 9.5' })),
  h('span', { class: 'fold-l' }, label()), extra);
  return [h('span', { class: 'fold-t' }, label()), button];
}

// A bay: its plate (which folds on narrow screens), its strips, and its counts.
function bay(mod, folds) {
  const written = mod.lessons.filter((l) => l.available).length;
  const id = `bay-${mod.id}`;
  const rackId = `bay-${mod.id}-strips`;
  const el = h('section', { class: 'bay', 'data-bay': mod.id, 'data-current': mod.current ? '' : null, 'aria-labelledby': id });
  const heading = foldHeading(el, {
    key: `map-${mod.id}`, open: mod.open, folds, controls: rackId,
    label: () => [h('span', { class: 'bay-n' }, mod.id), ' ', mod.title],
  });
  el.append(
    h('h3', { class: 'bay-plate', id }, heading),
    h('ol', { class: 'ms-rack', id: rackId }, mod.lessons.map(strip)),
    h('p', { class: 'bay-foot' }, `${plural(mod.lessons.length, 'lesson', 'lessons')}, ${fmtInt(written)} written`));
  return el;
}

function tierKey(tier, text) {
  return h('span', { class: 'lg-item', 'data-tier': tier },
    h('span', { class: 'tm', 'aria-hidden': 'true' }),
    h('span', null, h('b', null, TIER_LABEL[tier]), `: ${text}`));
}

// The key to the map, in words: what each strip state and each tier mark means.
function legend() {
  const swatch = (state, text) => h('span', { class: 'lg-item' },
    h('span', { class: 'lg-swatch', 'data-state': state, 'aria-hidden': 'true' }), text);
  return h('div', { class: 'map-legend', role: 'note', 'aria-label': 'How to read the map' },
    h('p', { class: 'lg-row' },
      swatch('passed', 'Stamped: passed'),
      swatch('current', 'Lifted: the lesson you are on'),
      swatch('written', 'Printed: written, open it'),
      swatch('blank', 'Blank stock: not written yet')),
    h('p', { class: 'lg-row' },
      tierKey('core', 'together a complete course'),
      tierKey('depth', 'goes further into a topic'),
      tierKey('specialist', 'for particular jobs')));
}

export function createCourseMap(model, folds = new Map()) {
  return h('div', { class: 'map', 'data-map': '' },
    legend(),
    model.parts.map((p) => h('section', { class: 'map-part', 'aria-labelledby': `part-${p.n}` },
      h('h2', { class: 'map-part-t', id: `part-${p.n}` }, `Part ${p.n}: ${p.title}`),
      h('div', { class: 'map-board' }, h('div', { class: 'bays' }, p.modules.map((mod) => bay(mod, folds)))))));
}
