// The page shell: a faceplate header with the Core-path gauge, a sidebar of every lesson
// (a drawer below 900px), and a main area that holds the home view, a lesson or an error.
// Lesson rows that are not written yet are shown but are not links.

import { h, svg, clear } from '../core/dom.js';
import { fmtInt } from '../core/format.js';
import { homeModel } from './model.js';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'core', label: 'Core' },
  { id: 'depth', label: 'Depth' },
  { id: 'specialist', label: 'Specialist' },
];
const TIER_LABEL = { core: 'Core', depth: 'Depth', specialist: 'Specialist' };
const NARROW = '(max-width: 899px)';

function tierMark(tier) {
  return h('span', { class: 'tier', 'data-tier': tier },
    h('span', { class: 'tm', 'aria-hidden': 'true' }), TIER_LABEL[tier] || tier);
}

function check() {
  return svg('svg', { class: 'ck', viewBox: '0 0 12 12', 'aria-hidden': 'true', focusable: 'false' },
    svg('path', { d: 'M2.2 6.4 5 9.2 9.8 3' }));
}

function doneMark() {
  return h('span', { class: 'done' }, check(), 'Done');
}

function count(n, total) {
  return `${fmtInt(n)} of ${fmtInt(total)}`;
}

function allLessons(model) {
  return model.parts.flatMap((p) => p.modules.flatMap((m) => m.lessons));
}

export function createShell(root, { index, store, onNavigate }) {
  const narrow = typeof matchMedia === 'function' ? matchMedia(NARROW) : { matches: false };
  let view = null;           // 'home' | 'lesson'
  let currentSlug = null;
  let lessonBody = null;     // where a lesson's content goes, while a lesson is shown
  let drawerOpen = false;

  function tier() {
    const t = store.pref('tier', 'all');
    return FILTERS.some((f) => f.id === t) ? t : 'all';
  }

  function model() {
    return homeModel(index, store, tier());
  }

  // ---- frame ----
  const menu = h('button', {
    class: 'menu', type: 'button', 'aria-controls': 'nav', 'aria-expanded': 'false',
    onclick: () => setDrawer(!drawerOpen),
  }, h('span', { class: 'bars', 'aria-hidden': 'true' }), h('span', { class: 'menu-l' }, 'Lessons'));
  const gauge = h('div', { class: 'gauge' });
  const header = h('header', { class: 'top' },
    menu,
    h('a', { class: 'brand', href: '#home' }, index.title),
    gauge);
  const nav = h('nav', { id: 'nav', class: 'side', 'aria-label': 'Lessons' });
  const scrim = h('div', { class: 'scrim', 'aria-hidden': 'true', onclick: () => setDrawer(false) });
  const main = h('main', { id: 'main', class: 'main', tabindex: '-1' });

  clear(root).append(header, h('div', { class: 'frame' }, nav, scrim, main));
  root.classList.add('shell');

  function setDrawer(open) {
    drawerOpen = Boolean(open) && narrow.matches;
    root.toggleAttribute('data-drawer', drawerOpen);
    menu.setAttribute('aria-expanded', String(drawerOpen));
    if (drawerOpen) {
      const target = nav.querySelector('[aria-current="page"]') || nav.querySelector('a');
      if (target) target.focus();
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawerOpen) {
      setDrawer(false);
      menu.focus();
    }
  });
  if (typeof narrow.addEventListener === 'function') narrow.addEventListener('change', () => setDrawer(false));
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a')) setDrawer(false);
  });

  // ---- header gauge: one segment per Core lesson ----
  function drawGauge(m) {
    const { corePassed, coreTotal } = m.progress;
    const segs = [];
    for (let i = 0; i < coreTotal; i++) segs.push(h('span', { class: i < corePassed ? 'on' : null }));
    clear(gauge).append(
      h('span', { class: 'gauge-l' }, 'Core path'),
      h('span', { class: 'gauge-bar', 'aria-hidden': 'true', style: `--n:${Math.max(coreTotal, 1)}` }, segs),
      h('span', { class: 'gauge-v' }, h('b', null, fmtInt(corePassed)), ` / ${fmtInt(coreTotal)}`,
        h('span', { class: 'vh' }, ' Core lessons passed')));
  }

  // ---- sidebar ----
  function navRow(l) {
    const meta = h('span', { class: 'meta' }, tierMark(l.tier),
      l.available ? null : h('span', { class: 'nw' }, 'Not written yet'),
      l.passed ? doneMark() : null);
    const inner = [h('span', { class: 'lid' }, l.id), h('span', { class: 'lt' }, l.title), meta];
    const current = l.available && l.slug === currentSlug;
    return h('li', { 'data-nav-lesson': l.id, 'data-tier': l.tier, hidden: !l.shown && !current },
      l.available
        ? h('a', { href: `#${l.slug}`, 'aria-current': current ? 'page' : null }, inner)
        : h('span', { class: 'off', 'aria-disabled': 'true' }, inner));
  }

  function drawNav(m) {
    clear(nav).append(
      h('a', { class: 'side-home', href: '#home', 'aria-current': view === 'home' ? 'page' : null }, 'Course map'),
      ...m.parts.map((p) => h('section', { class: 'side-part' },
        h('h2', null, h('span', { class: 'pn' }, `Part ${p.n}`), p.title),
        p.modules.map((mod) => h('section', {
          class: 'side-mod',
          hidden: !mod.lessons.some((l) => l.shown || (l.available && l.slug === currentSlug)),
        },
        h('h3', null, h('span', { class: 'mid' }, mod.id), mod.title),
        h('ol', null, mod.lessons.map(navRow)))))));
  }

  // ---- home ----
  function lamp(l) {
    const state = l.passed ? 'passed' : l.available ? 'written' : 'unwritten';
    return h('span', { class: 'lamp', 'data-tier': l.tier, 'data-state': state, 'data-dim': l.shown ? null : 'true' });
  }

  function panel(m) {
    const lessons = allLessons(m);
    const written = lessons.filter((l) => l.available).length;
    const rows = Math.max(1, ...m.parts.flatMap((p) => p.modules.map((mod) => mod.lessons.length)));
    return h('figure', { class: 'panel' },
      h('div', {
        class: 'panel-grid', role: 'img', style: `--rows:${rows}`,
        'aria-label': `Course map: ${fmtInt(lessons.length)} lessons in ${fmtInt(m.parts.length)} parts; ${fmtInt(written)} written, ${fmtInt(m.progress.passed)} passed.`,
      },
      m.parts.map((p) => h('div', { class: 'pgrp', style: `--n:${p.modules.length}` },
        h('div', { class: 'pcols' }, p.modules.map((mod) => h('div', { class: 'mcol' },
          h('div', { class: 'lamps' }, mod.lessons.map(lamp)),
          h('span', { class: 'mcol-id' }, mod.id)))),
        h('div', { class: 'plabel' }, h('b', null, `Part ${p.n}`), h('span', null, p.title))))),
      h('figcaption', { class: 'key' },
        ['core', 'depth', 'specialist'].map((t) => h('span', null, h('span', { class: 'lamp', 'data-tier': t, 'data-state': 'unwritten' }), TIER_LABEL[t])),
        h('span', null, h('span', { class: 'lamp', 'data-tier': 'core', 'data-state': 'written' }), 'Written'),
        h('span', null, h('span', { class: 'lamp', 'data-tier': 'core', 'data-state': 'passed' }), 'Passed')));
  }

  function filterBar(m) {
    const lessons = allLessons(homeModel(index, store, 'all'));
    const n = (id) => (id === 'all' ? lessons.length : lessons.filter((l) => l.tier === id).length);
    const current = tier();
    return h('div', { class: 'filter', role: 'group', 'aria-label': 'Show lessons by tier' },
      FILTERS.map((f) => h('button', {
        type: 'button', 'data-tier-filter': f.id, 'aria-pressed': String(f.id === current),
        onclick: () => {
          store.setPref('tier', f.id);
          refreshProgress();
          const again = main.querySelector(`[data-tier-filter="${f.id}"]`);
          if (again) again.focus();
        },
      }, f.id === 'all' ? null : h('span', { class: 'tm', 'data-tier': f.id, 'aria-hidden': 'true' }), f.label, h('span', { class: 'n' }, fmtInt(n(f.id))))));
  }

  function readouts(m) {
    const { corePassed, coreTotal, passed, total } = m.progress;
    return h('dl', { class: 'readouts' },
      h('div', null, h('dt', null, 'Core path'), h('dd', null, h('b', null, fmtInt(corePassed)), ` of ${fmtInt(coreTotal)} passed`)),
      h('div', null, h('dt', null, 'All lessons'), h('dd', null, h('b', null, fmtInt(passed)), ` of ${fmtInt(total)} passed`)));
  }

  function mapRow(l) {
    const meta = h('span', { class: 'meta' }, tierMark(l.tier),
      l.available && l.minutes ? h('span', null, `${fmtInt(l.minutes)} min`) : null,
      l.available ? null : h('span', { class: 'nw' }, 'Not written yet'),
      l.passed ? doneMark() : null);
    const inner = [
      h('span', { class: 'lid' }, l.id),
      h('span', { class: 'lt' }, l.title),
      l.available && l.summary ? h('span', { class: 'sum' }, l.summary) : null,
      meta,
    ];
    return h('li', { 'data-lesson': l.id, 'data-tier': l.tier, hidden: !l.shown },
      l.available ? h('a', { href: `#${l.slug}` }, inner) : h('span', { class: 'off', 'aria-disabled': 'true' }, inner));
  }

  function drawHome(m) {
    const resume = m.resume
      ? h('button', {
        type: 'button', class: 'go', 'data-continue': '',
        onclick: () => onNavigate({ view: 'lesson', slug: m.resume.slug, step: m.resume.step }),
      }, h('span', null, 'Continue'), h('span', { class: 'go-t' },
        m.resume.title, m.resume.step ? `, step ${fmtInt(m.resume.step)}` : ''))
      : null;
    const written = allLessons(m).filter((l) => l.available).length;
    clear(main).append(h('div', { class: 'home' },
      h('section', { class: 'intro' },
        h('h1', { tabindex: '-1' }, index.title),
        h('p', { class: 'lede' },
          `${fmtInt(index.counts.lessons)} lessons in ${fmtInt(m.parts.length)} parts. An agent is a model plus a harness; `
          + 'the course follows one agent at work and opens one more layer of its harness in each module.'),
        panel(m),
        h('div', { class: 'deck' }, filterBar(m), readouts(m), resume),
        h('p', { class: 'note' }, `${fmtInt(written)} of ${fmtInt(index.counts.lessons)} lessons are written so far. The rest are listed so you can see where each one fits.`)),
      m.parts.map((p) => h('section', { class: 'part', 'aria-label': `Part ${p.n}: ${p.title}` },
        h('h2', null, h('span', { class: 'pn' }, `Part ${p.n}`), p.title),
        h('div', { class: 'mods' }, p.modules.map((mod) => h('section', {
          class: 'mod', hidden: !mod.lessons.some((l) => l.shown),
        },
        h('h3', null, h('span', { class: 'mid' }, mod.id), mod.title),
        h('ol', { class: 'rows' }, mod.lessons.map(mapRow)))))))));
  }

  // ---- lesson ----
  function lessonHead(entry) {
    const titles = new Map(allLessons(homeModel(index, store, 'all')).map((l) => [l.id, l]));
    const pre = (entry.prerequisites || []).map((id) => titles.get(id)).filter(Boolean);
    return h('header', { class: 'lhead' },
      h('p', { class: 'lmeta' },
        h('span', { class: 'lid' }, entry.id), tierMark(entry.tier),
        entry.minutes ? h('span', null, `${fmtInt(entry.minutes)} min`) : null,
        entry.draft ? h('span', { class: 'draft' }, 'Draft') : null,
        store.isPassed(entry.id) ? doneMark() : null),
      h('h1', { tabindex: '-1' }, entry.title),
      entry.summary ? h('p', { class: 'lede' }, entry.summary) : null,
      pre.length ? h('p', { class: 'pre' }, 'Before this: ', pre.map((l, i) => [
        i ? ', ' : null,
        l.available ? h('a', { href: `#${l.slug}` }, `${l.id} ${l.title}`) : `${l.id} ${l.title} (not written yet)`,
      ])) : null);
  }

  function setView(next) {
    view = next;
    root.setAttribute('data-view', next);
  }

  // ---- public ----
  function showHome() {
    const first = view !== 'home';
    setView('home');
    currentSlug = null;
    lessonBody = null;
    const m = model();
    drawGauge(m);
    drawNav(m);
    drawHome(m);
    if (first) window.scrollTo(0, 0);
  }

  function showLesson(entry, renderInto) {
    const first = view !== 'lesson' || currentSlug !== entry.slug;
    setView('lesson');
    currentSlug = entry.slug;
    const m = model();
    drawGauge(m);
    drawNav(m);
    lessonBody = h('div', { class: 'lbody' });
    clear(main).append(h('article', { class: 'lesson', 'data-lesson-view': entry.id }, lessonHead(entry), lessonBody));
    if (typeof renderInto === 'function') renderInto(lessonBody);
    if (first) window.scrollTo(0, 0);
  }

  function showError(message, onRetry) {
    const retry = h('button', { type: 'button', class: 'go', 'data-retry': '', onclick: () => onRetry && onRetry() }, 'Retry');
    const box = h('div', { class: 'alert', role: 'alert', 'data-error': '' },
      svg('svg', { class: 'alert-mark', viewBox: '0 0 20 20', 'aria-hidden': 'true', focusable: 'false' },
        svg('path', { d: 'M10 2 19 18H1Z' }), svg('path', { class: 'bang', d: 'M10 8v4.5M10 14.6v.4' })),
      h('div', null, h('p', { class: 'alert-t' }, message),
        h('p', null, 'Check the connection, then try again. The rest of the course still works from the list of lessons.'),
        onRetry ? retry : null));
    clear(lessonBody || main).append(box);
    if (onRetry) retry.focus({ preventScroll: true });
  }

  function refreshProgress() {
    const m = model();
    drawGauge(m);
    drawNav(m);
    if (view === 'home') drawHome(m);
  }

  return { showHome, showLesson, showError, refreshProgress };
}
