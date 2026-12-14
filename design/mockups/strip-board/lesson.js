// Lesson 02.2 in the Strip Board language: the briefing sheet (every section in order, the
// sources, the terms) beside the board. All text and data come from data/02-2.json.

import { fmtInt } from './course-core/format.js';
import { h } from './board.js';
import { createStageHost } from './stage.js';
import { createListing, createCheck, frameworkList, sourceList, termList, markTerms } from './sections.js';
import { applyQuery } from './page.js';

applyQuery();

const SECTIONS = [
  ['problem', 'The problem'], ['watch', 'Watch it run'], ['hood', 'Under the hood'], ['try', 'Try it'],
  ['production', 'In production'], ['frameworks', 'In the frameworks'], ['check', 'Check'], ['build', 'Build step'],
];
const TIER = { core: 'Core', depth: 'Depth', specialist: 'Specialist' };

function find(index, id) {
  for (const part of index.parts) {
    for (const mod of part.modules) {
      const i = mod.lessons.findIndex(l => l.id === id);
      if (i >= 0) return { part, mod, lesson: mod.lessons[i], n: i + 1, of: mod.lessons.length };
    }
  }
  return null;
}

function head(lesson, index) {
  const p = find(index, lesson.id);
  const pre = lesson.prerequisites.map(id => find(index, id)).filter(Boolean);
  return h('header', { class: 'lhead', id: 'top' },
    p ? h('nav', { class: 'crumbs', 'aria-label': 'Where this lesson sits' },
      h('ol', null,
        h('li', null, h('a', { href: 'index.html' }, `Part ${p.part.n}: ${p.part.title}`)),
        h('li', null, `Module ${p.mod.id}: ${p.mod.title}`),
        h('li', { 'aria-current': 'page' }, `Lesson ${p.n} of ${p.of}`))) : null,
    h('h1', { class: 'ltitle' }, lesson.title),
    h('p', { class: 'lead' }, lesson.summary),
    h('p', { class: 'lmeta' },
      h('span', { class: 'lid' }, lesson.id),
      h('span', { class: 'tier', 'data-tier': lesson.tier }, h('span', { class: 'tm', 'aria-hidden': 'true' }), TIER[lesson.tier] || lesson.tier),
      h('span', null, `${fmtInt(lesson.minutes)} min`),
      h('span', null, `${fmtInt(lesson.stage.steps.length)} steps`),
      ...pre.map(x => h('span', null, `Before this: ${x.lesson.id} ${x.lesson.title}${x.lesson.available ? '' : ' (not written yet)'}`))));
}

function section(key, label, html, ...extra) {
  const prose = h('div', { class: 'prose' });
  prose.innerHTML = html || '';
  return h('section', { class: 'lsec', id: `sec-${key}`, 'data-section': key, 'aria-labelledby': `h-${key}` },
    h('h2', { id: `h-${key}` }, label), prose, ...extra);
}

function sectionIndex(entries) {
  const links = entries.map(([key, label]) => h('a', { href: `#sec-${key}`, 'data-index': key }, label));
  const nav = h('nav', { class: 'sindex', 'aria-label': 'Sections of this lesson' },
    h('ol', null, ...links.map(a => h('li', null, a))));
  const seen = new Map();
  const io = new IntersectionObserver(es => {
    for (const e of es) seen.set(e.target.id, e.isIntersecting);
    const first = entries.find(([key]) => seen.get(`sec-${key}`));
    for (const a of links) {
      if (first && a.dataset.index === first[0]) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  }, { rootMargin: '-15% 0px -55% 0px' });
  return { nav, watch: el => io.observe(el) };
}

async function main() {
  const app = document.getElementById('app');
  let lesson;
  let index;
  try {
    [lesson, index] = await Promise.all([
      fetch('data/02-2.json').then(r => r.json()),
      fetch('data/index.json').then(r => r.json()),
    ]);
  } catch (err) {
    app.replaceChildren(h('p', { class: 'load-error' }, `The lesson data did not load (${err.message}). Serve this folder over HTTP and reload.`));
    return;
  }
  document.title = `${lesson.id} ${lesson.title} · Agent harness course`;
  const S = lesson.sections;
  const stage = createStageHost(lesson);
  const listings = Object.entries(lesson.code || {}).map(([id, block]) => createListing(id, block));
  stage.onStep(snap => { for (const l of listings) l.update(snap); });

  const checks = h('div', { class: 'checks' },
    ...lesson.checks.map((item, i) => createCheck(item, stage.mainRun, i + 1)),
    h('p', { class: 'chk-note' }, 'Answers are graded on this page and kept in memory only; nothing is saved.'));

  const secs = {
    problem: section('problem', 'The problem', S.problem),
    watch: section('watch', 'Watch it run', S.watch,
      h('p', { class: 'watch-lead' }, 'The board is the harness. The rack is the window it keeps, the dark slot is the model, the printer runs the tool. The stations a step uses are lit; the others dim.'),
      h('p', { class: 'keys' }, 'While the board is on screen: ', h('kbd', null, 'Left'), ' and ', h('kbd', null, 'Right'), ' step, ',
        h('kbd', null, 'Space'), ' plays, ', h('kbd', null, '1'), ' to ', h('kbd', null, '9'), ' jump. Hover or focus a strip to read it; press it to turn it over. Token counts are estimates, about four characters per token; the plates count model calls and tool calls.')),
    hood: section('hood', 'Under the hood', S.hood, ...listings.map(l => l.el)),
    try: section('try', 'Try it', S.try, stage.whatIf),
    production: section('production', 'In production', S.production),
    frameworks: section('frameworks', 'In the frameworks', S.frameworks, frameworkList(lesson.frameworks)),
    check: section('check', 'Check', S.check, checks),
    build: section('build', 'Build step', S.build),
  };
  const sources = h('section', { class: 'lsec', id: 'sec-sources', 'data-sources': '', 'aria-labelledby': 'h-sources' },
    h('h2', { id: 'h-sources' }, 'Sources'), sourceList(lesson.sources));
  const terms = h('aside', { class: 'terms-box', 'aria-labelledby': 'h-terms' },
    h('h2', { id: 'h-terms' }, 'Terms in this lesson'), termList(lesson.terms));
  const idx = sectionIndex([...SECTIONS.filter(([k]) => S[k] !== undefined), ['sources', 'Sources']]);

  app.replaceChildren(idx.nav, head(lesson, index), secs.problem, terms, secs.watch,
    h('div', { class: 'board-col' }, stage.root), stage.ledger,
    secs.hood, secs.try, secs.production, secs.frameworks, secs.check, secs.build, sources);
  for (const el of [...Object.values(secs), sources]) idx.watch(el);
  markTerms(app, lesson.terms);
  stage.start();
}

main();
