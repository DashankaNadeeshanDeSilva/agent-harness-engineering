// Home mock-up: the course map as a strip board. One bay per module, one strip per lesson,
// from data/index.json. Progress is SAMPLE data (see SAMPLE_PASSED): no learner has passed
// anything, and only 02.2 is written.

import { h } from './board.js';
import { fmtInt } from './course-core/format.js';
import { applyQuery } from './page.js';

applyQuery();

const SAMPLE_PASSED = new Set(['01.1', '01.2', '01.3', '01.4', '01.5', '01.6', '02.1']);
const CURRENT = '02.2';
const TIER = { core: 'Core', depth: 'Depth', specialist: 'Specialist' };

function tierMark(tier) {
  return h('span', { class: 'tier', 'data-tier': tier }, h('span', { class: 'tm', 'aria-hidden': 'true' }), TIER[tier] || tier);
}

function lessonStrip(l) {
  const state = l.id === CURRENT ? 'current' : SAMPLE_PASSED.has(l.id) ? 'passed' : 'blank';
  const href = l.id === CURRENT ? 'lesson.html' : null;
  const status = state === 'current' ? 'current lesson' : state === 'passed' ? 'passed (sample)' : 'not written yet';
  const kids = [
    h('span', { class: 'ls-band' }, h('span', { class: 'code' }, l.id)),
    h('span', { class: 'ls-title' }, l.title),
    h('span', { class: 'ls-meta' }, tierMark(l.tier), l.minutes ? h('span', null, `${fmtInt(l.minutes)} min`) : null),
    state === 'passed' ? h('span', { class: 'stamp', 'aria-hidden': 'true' }, 'PASSED') : null,
    state === 'current' ? h('span', { class: 'here', 'aria-hidden': 'true' }, 'Current lesson') : null,
    h('span', { class: 'vh' }, `, ${status}`),
  ];
  return h('li', { class: 'ls', 'data-state': state, 'data-lesson': l.id },
    h('div', { class: 'ls-slab' },
      href ? h('a', { class: 'ls-face', href }, ...kids) : h('span', { class: 'ls-face' }, ...kids),
      h('span', { class: 'edge' })));
}

function bay(m) {
  const written = m.lessons.filter(l => l.available).length;
  const id = `bay-${m.id}`;
  const current = m.lessons.some(l => l.id === CURRENT);
  return h('section', { class: 'bay', 'data-current': current ? 'yes' : null, 'aria-labelledby': id },
    h('h3', { class: 'bay-plate', id }, h('span', { class: 'bay-n' }, m.id), ' ', m.title),
    h('ol', { class: 'ls-rack' }, ...m.lessons.map(lessonStrip)),
    h('p', { class: 'bay-foot' }, `${fmtInt(m.lessons.length)} lessons, ${written ? `${fmtInt(written)} written` : 'none written yet'}`));
}

function resume(index) {
  for (const p of index.parts) {
    for (const m of p.modules) {
      const l = m.lessons.find(x => x.id === CURRENT);
      if (!l) continue;
      return h('a', { class: 'resume', href: 'lesson.html', 'data-resume': '' },
        h('span', { class: 'plate' }, h('span', { class: 'pn' }, 'Continue', h('span', { class: 'pj' }, `Part ${p.n}, module ${m.id}: ${m.title}`))),
        h('span', { class: 'resume-strip' },
          h('span', { class: 'ls-band' }, h('span', { class: 'code' }, l.id)),
          h('span', { class: 'resume-t' }, l.title),
          h('span', { class: 'resume-m' }, `${fmtInt(l.minutes)} min`)));
    }
  }
  return null;
}

async function main() {
  const app = document.getElementById('app');
  try {
    const index = await fetch('data/index.json').then(r => r.json());
    const modules = index.parts.reduce((n, p) => n + p.modules.length, 0);
    app.replaceChildren(
      h('header', { class: 'home-head' },
        h('h1', { class: 'home-title' }, index.title),
        h('p', { class: 'lead' }, `${fmtInt(index.counts.lessons)} lessons on AI agents and the harness around them, in ${fmtInt(index.parts.length)} parts and ${fmtInt(modules)} modules. Each lesson is a strip on this board.`),
        resume(index)),
      h('div', { class: 'legend', role: 'note' },
        h('span', { class: 'lg', 'data-lg': 'passed' }, h('span', { class: 'lg-mark' }), 'Stamped: passed'),
        h('span', { class: 'lg', 'data-lg': 'current' }, h('span', { class: 'lg-mark' }), 'Lifted: current'),
        h('span', { class: 'lg', 'data-lg': 'blank' }, h('span', { class: 'lg-mark' }), 'Blank stock: not written yet'),
        tierMark('core'), tierMark('depth'), tierMark('specialist')),
      ...index.parts.map(p => h('section', { class: 'part', 'aria-labelledby': `part-${p.n}` },
        h('h2', { class: 'part-title', id: `part-${p.n}` }, `Part ${p.n}: ${p.title}`),
        h('div', { class: 'part-board' }, h('div', { class: 'bays' }, ...p.modules.map(bay))))));
  } catch (err) {
    app.replaceChildren(h('p', { class: 'load-error' }, `The course index did not load (${err.message}). Serve this folder over HTTP and reload.`));
  }
}

main();
