// The course map on the home view: the strip board. One section per part, one bay per
// module, one strip per lesson, all from homeModel. A strip's state is drawn and also said in
// words: stamped PASSED, lifted with "Current lesson", written stock, or blank stock. Written
// lessons are links. The current module's bay carries the solid ink plate.

import { h } from '../core/dom.js';
import { fmtInt } from '../core/format.js';

export const TIER_LABEL = { core: 'Core', depth: 'Depth', specialist: 'Specialist' };

const STATUS = {
  current: 'current lesson',
  passed: 'passed',
  written: 'written',
  blank: 'not written yet',
};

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
    l.state === 'passed' ? h('span', { class: 'stamp', 'aria-hidden': 'true' }, 'PASSED') : null,
    l.state === 'current' ? h('span', { class: 'here', 'aria-hidden': 'true' }, 'Current lesson') : null,
    h('span', { class: 'vh' }, `, ${STATUS[l.state]}`),
  ];
  const face = l.available && l.slug
    ? h('a', { class: 'ms-face', href: `#${l.slug}` }, kids)
    : h('span', { class: 'ms-face' }, kids);
  return h('li', { class: 'ms', 'data-map-strip': l.id, 'data-state': l.state, 'data-tier': l.tier }, face);
}

function bay(mod) {
  const written = mod.lessons.filter((l) => l.available).length;
  const id = `bay-${mod.id}`;
  return h('section', { class: 'bay', 'data-bay': mod.id, 'data-current': mod.current ? '' : null, 'aria-labelledby': id },
    h('h3', { class: 'bay-plate', id }, h('span', { class: 'bay-n' }, mod.id), ' ', mod.title),
    h('ol', { class: 'ms-rack' }, mod.lessons.map(strip)),
    h('p', { class: 'bay-foot' }, `${plural(mod.lessons.length, 'lesson', 'lessons')}, ${fmtInt(written)} written`));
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

export function createCourseMap(model) {
  return h('div', { class: 'map', 'data-map': '' },
    legend(),
    model.parts.map((p) => h('section', { class: 'map-part', 'aria-labelledby': `part-${p.n}` },
      h('h2', { class: 'map-part-t', id: `part-${p.n}` }, `Part ${p.n}: ${p.title}`),
      h('div', { class: 'map-board' }, h('div', { class: 'bays' }, p.modules.map(bay))))));
}
