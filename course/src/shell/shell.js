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

  // ---- sidebar: built once, then updated in place so its scroll position survives ----
  const navHome = h('a', { class: 'side-home', href: '#home' }, 'Course map');
  const filterNote = h('p', { class: 'side-filter', hidden: true });
  const navParts = [];   // [{el, modules: [{el, rows: [{lesson, li, link, meta}]}]}]

  function navRow(l) {
    const meta = h('span', { class: 'meta' }, tierMark(l.tier),
      l.available ? null : h('span', { class: 'nw' }, 'Not written yet'));
    const inner = [h('span', { class: 'lid' }, l.id), h('span', { class: 'lt' }, l.title), meta];
    const link = l.available ? h('a', { href: `#${l.slug}` }, inner) : null;
    const li = h('li', { 'data-nav-lesson': l.id, 'data-tier': l.tier },
      link || h('span', { class: 'off', 'aria-disabled': 'true' }, inner));
    return { lesson: l, li, link, meta };
  }

  function buildNav(m) {
    const parts = m.parts.map((p) => {
      const modules = p.modules.map((mod) => {
        const rows = mod.lessons.map(navRow);
        const el = h('section', { class: 'side-mod' },
          h('h3', null, h('span', { class: 'mid' }, mod.id), mod.title),
          h('ol', null, rows.map((r) => r.li)));
        return { el, rows };
      });
      const el = h('section', { class: 'side-part' },
        h('h2', null, h('span', { class: 'pn' }, `Part ${p.n}`), p.title),
        modules.map((mod) => mod.el));
      return { el, modules };
    });
    navParts.push(...parts);
    clear(nav).append(filterNote, navHome, ...parts.map((p) => p.el));
  }

  function updateNav(m) {
    if (view === 'home') navHome.setAttribute('aria-current', 'page');
    else navHome.removeAttribute('aria-current');
    const t = tier();
    const showNote = view === 'lesson' && t !== 'all';
    filterNote.hidden = !showNote;
    if (showNote) {
      clear(filterNote).append(
        h('span', null, `Showing ${TIER_LABEL[t]} lessons only.`),
        h('button', { type: 'button', 'data-clear-filter': '', onclick: clearFilter }, 'Show all lessons'));
    }
    m.parts.forEach((p, i) => {
      const part = navParts[i];
      let partShown = false;
      p.modules.forEach((mod, j) => {
        const module = part.modules[j];
        let modShown = false;
        mod.lessons.forEach((l, k) => {
          const row = module.rows[k];
          const current = l.available && l.slug === currentSlug;
          row.li.hidden = !l.shown && !current;
          if (!row.li.hidden) modShown = true;
          if (row.link) {
            if (current) row.link.setAttribute('aria-current', 'page');
            else row.link.removeAttribute('aria-current');
          }
          const done = row.meta.querySelector('.done');
          if (l.passed && !done) row.meta.append(doneMark());
          if (!l.passed && done) done.remove();
        });
        module.el.hidden = !modShown;
        if (modShown) partShown = true;
      });
      part.el.hidden = !partShown;
    });
  }

  function clearFilter() {
    store.setPref('tier', 'all');
    refreshProgress();
    navHome.focus({ preventScroll: true });
  }

  // ---- home ----
  function lamp(l) {
    const state = l.passed ? 'passed' : l.available ? 'written' : 'unwritten';
    return h('span', { class: 'lamp', 'data-tier': l.tier, 'data-state': state, 'data-dim': l.shown ? null : 'true' });
  }

  // The key's lamps: the same marks as the panel, larger.
  function keyLamp(tierId, state) {
    return h('span', { class: 'lamp', 'data-tier': tierId, 'data-state': state });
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
        ['core', 'depth', 'specialist'].map((t) => h('span', null, keyLamp(t, 'unwritten'), TIER_LABEL[t])),
        h('span', null, keyLamp('core', 'written'), 'Written: ringed'),
        h('span', null, keyLamp('core', 'passed'), 'Passed: lit, with a check')));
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
      m.parts.map((p) => h('section', { class: 'part', 'aria-label': `Part ${p.n}: ${p.title}`, hidden: !p.shown },
        h('h2', null, h('span', { class: 'pn' }, `Part ${p.n}`), p.title),
        h('div', { class: 'mods' }, p.modules.map((mod) => h('section', {
          class: 'mod', hidden: !mod.shown,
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

  // Move focus to the new view's heading after a navigation, so a screen reader announces
  // it and keyboard focus does not fall to the body. Not on the first render.
  let rendered = false;
  function focusHeading() {
    const heading = main.querySelector('h1');
    if (rendered && heading) heading.focus({ preventScroll: true });
    rendered = true;
  }

  // ---- public ----
  function showHome() {
    const first = view !== 'home';
    setView('home');
    currentSlug = null;
    lessonBody = null;
    const m = model();
    drawGauge(m);
    updateNav(m);
    drawHome(m);
    if (first) {
      window.scrollTo(0, 0);
      focusHeading();
    }
  }

  // Called once when a lesson starts loading and again when its bundle arrives. The second
  // call for the same lesson replaces only the body, so the heading and its focus stay.
  function showLesson(entry, renderInto) {
    const first = view !== 'lesson' || currentSlug !== entry.slug || !lessonBody;
    setView('lesson');
    currentSlug = entry.slug;
    const m = model();
    drawGauge(m);
    updateNav(m);
    if (first) {
      lessonBody = h('div', { class: 'lbody' });
      clear(main).append(h('article', { class: 'lesson', 'data-lesson-view': entry.id }, lessonHead(entry), lessonBody));
      if (typeof renderInto === 'function') renderInto(lessonBody);
      window.scrollTo(0, 0);
      focusHeading();
      return;
    }
    const lost = lessonBody.contains(document.activeElement);
    clear(lessonBody);
    if (typeof renderInto === 'function') renderInto(lessonBody);
    if (lost) focusHeading();
  }

  function showError(message, onRetry) {
    const retry = h('button', { type: 'button', class: 'go', 'data-retry': '', onclick: () => onRetry && onRetry() }, 'Retry');
    const box = h('div', { class: 'alert', role: 'alert', 'data-error': '' },
      svg('svg', { class: 'alert-mark', viewBox: '0 0 20 20', 'aria-hidden': 'true', focusable: 'false' },
        svg('path', { d: 'M10 2 19 18H1Z' }), svg('path', { class: 'bang', d: 'M10 8v4.5M10 14.6v.4' })),
      h('div', null, h('p', { class: 'alert-t' }, message),
        h('p', null, 'Check the connection, then try again. The rest of the course still works from the list of lessons.'),
        onRetry ? retry : null));
    const active = document.activeElement;
    const ours = !active || active === document.body || main.contains(active);
    clear(lessonBody || main).append(box);
    if (onRetry && ours) retry.focus({ preventScroll: true });
  }

  function refreshProgress() {
    const m = model();
    drawGauge(m);
    updateNav(m);
    if (view === 'home') drawHome(m);
  }

  buildNav(homeModel(index, store, 'all'));

  return { showHome, showLesson, showError, refreshProgress };
}
