// The page shell: a header (the course name, the Lessons button and the Core path count), the
// Lessons drawer, and a main area that holds the home view, a lesson or an error. The drawer
// is a modal dialog at every width, so the lesson sheet and its board keep the whole page.
// Home is the course map as a strip board, then the plain lesson list, which is the
// accessible navigation and the only part the tier filter acts on.

import { h, svg, clear } from '../core/dom.js';
import { fmtInt } from '../core/format.js';
import { formatHash } from '../core/router.js';
import { homeModel, shownCounts } from './model.js';
import { createCourseMap, foldHeading, tierMark, plural, TIER_LABEL } from './map.js';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'core', label: 'Core' },
  { id: 'depth', label: 'Depth' },
  { id: 'specialist', label: 'Specialist' },
];

function check() {
  return svg('svg', { class: 'ck', viewBox: '0 0 12 12', 'aria-hidden': 'true', focusable: 'false' },
    svg('path', { d: 'M2.2 6.4 5 9.2 9.8 3' }));
}

function doneMark() {
  return h('span', { class: 'done' }, check(), 'Passed');
}

function allLessons(model) {
  return model.parts.flatMap((p) => p.modules.flatMap((m) => m.lessons));
}

// The part and module that hold a lesson, for the Continue and Start plates.
function placeOf(model, id) {
  for (const p of model.parts) {
    for (const mod of p.modules) {
      const lesson = mod.lessons.find((l) => l.id === id);
      if (lesson) return { part: p, mod, lesson };
    }
  }
  return null;
}

export function createShell(root, { index, store, onNavigate }) {
  let view = null;           // 'home' | 'lesson'
  let currentSlug = null;
  let lessonBody = null;     // where a lesson's content goes, while a lesson is shown
  let lessonTop = null;      // the lesson's head, handed to renderInto with the body
  const folds = new Map();   // bays and list modules the learner opened or closed on a narrow screen

  function tier() {
    const t = store.pref('tier', 'all');
    return FILTERS.some((f) => f.id === t) ? t : 'all';
  }

  function model() {
    return homeModel(index, store, tier());
  }

  // ---- frame ----
  const menu = h('button', {
    class: 'menu', type: 'button', 'aria-controls': 'lessons', 'aria-expanded': 'false', 'aria-haspopup': 'dialog',
    onclick: () => openDrawer(),
  }, h('span', { class: 'bars', 'aria-hidden': 'true' }), h('span', null, 'Lessons'));
  const count = h('p', { class: 'corepath' });
  const header = h('header', { class: 'top' },
    menu,
    h('a', { class: 'brand', href: '#home' }, index.title),
    count);
  const nav = h('nav', { class: 'side', 'aria-label': 'All lessons' });
  const close = h('button', { class: 'drawer-x', type: 'button', onclick: () => closeDrawer() },
    svg('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d: 'M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5' })),
    h('span', null, 'Close'));
  const drawer = h('dialog', { id: 'lessons', class: 'drawer', 'aria-labelledby': 'lessons-t' },
    h('div', { class: 'drawer-in' },
      h('div', { class: 'drawer-head' }, h('h2', { id: 'lessons-t' }, 'Lessons'), close),
      nav));
  const main = h('main', { id: 'main', class: 'main', tabindex: '-1' });

  clear(root).append(header, main, drawer);
  root.classList.add('shell');

  // ---- the Lessons drawer: a modal dialog, so the page behind is inert ----
  function drawerOpen() {
    return drawer.hasAttribute('open');
  }

  function openDrawer() {
    if (drawerOpen()) return;
    if (typeof drawer.showModal === 'function') drawer.showModal();
    else drawer.setAttribute('open', '');
    root.setAttribute('data-drawer', '');
    menu.setAttribute('aria-expanded', 'true');
    const target = nav.querySelector('[aria-current="page"]') || nav.querySelector('a');
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'center' });
    }
  }

  function closeDrawer() {
    if (!drawerOpen()) return;
    if (typeof drawer.close === 'function') drawer.close();
    else {
      drawer.removeAttribute('open');
      drawer.dispatchEvent(new Event('close'));
    }
  }

  // Escape closes the dialog by itself (its cancel event); every way of closing ends here.
  drawer.addEventListener('close', () => {
    root.removeAttribute('data-drawer');
    menu.setAttribute('aria-expanded', 'false');
    const active = document.activeElement;
    if (!active || active === document.body || drawer.contains(active)) menu.focus({ preventScroll: true });
  });
  // A click on the backdrop lands on the dialog itself: the inner box fills the rest.
  drawer.addEventListener('click', (e) => {
    if (e.target === drawer || e.target.closest('a')) closeDrawer();
  });
  // While the drawer is open its keys are its own: the stage behind it never sees them.
  // Stopping propagation leaves each key's default action (scroll, Tab, Escape) alone.
  window.addEventListener('keydown', (e) => {
    if (drawerOpen()) e.stopPropagation();
  }, true);

  // ---- header count ----
  function drawCount(m) {
    const { corePassed, coreTotal } = m.progress;
    clear(count).append('Core path ', h('b', null, fmtInt(corePassed)), ` of ${fmtInt(coreTotal)}`,
      h('span', { class: 'vh' }, ' lessons passed'));
  }

  // ---- drawer list: built once, then updated in place so its scroll position survives ----
  const navHome = h('a', { class: 'side-home', href: '#home' }, 'Course map');
  const navRows = [];   // [{lesson, li, link, meta}]

  function navRow(l) {
    const meta = h('span', { class: 'meta' }, tierMark(l.tier),
      l.available ? null : h('span', { class: 'nw' }, 'Not written yet'));
    const inner = [h('span', { class: 'lid' }, l.id), h('span', { class: 'lt' }, l.title), meta];
    const link = l.available ? h('a', { href: `#${l.slug}` }, inner) : null;
    const li = h('li', { 'data-nav-lesson': l.id, 'data-tier': l.tier },
      link || h('span', { class: 'off', 'aria-disabled': 'true' }, inner));
    navRows.push({ lesson: l, li, link, meta });
    return li;
  }

  function buildNav(m) {
    clear(nav).append(navHome, ...m.parts.map((p) => h('section', { class: 'side-part' },
      h('h3', null, h('span', { class: 'pn' }, `Part ${p.n}`), p.title),
      p.modules.map((mod) => h('section', { class: 'side-mod' },
        h('h4', null, h('span', { class: 'mid' }, mod.id), mod.title),
        h('ol', null, mod.lessons.map(navRow)))))));
  }

  function updateNav(m) {
    if (view === 'home') navHome.setAttribute('aria-current', 'page');
    else navHome.removeAttribute('aria-current');
    const passed = new Set(allLessons(m).filter((l) => l.passed).map((l) => l.id));
    for (const row of navRows) {
      if (row.link) {
        if (row.lesson.slug === currentSlug) row.link.setAttribute('aria-current', 'page');
        else row.link.removeAttribute('aria-current');
      }
      const done = row.meta.querySelector('.done');
      if (passed.has(row.lesson.id) && !done) row.meta.append(doneMark());
      if (!passed.has(row.lesson.id) && done) done.remove();
    }
  }

  // ---- home ----
  // The Continue plate (from resume) or the Start plate (from start): a solid plate with the
  // part and module, beside the lesson's lifted strip.
  function goPlate(m) {
    const target = m.resume
      ? { id: (allLessons(m).find((l) => l.state === 'current') || {}).id, slug: m.resume.slug, step: m.resume.step, verb: 'Continue' }
      : m.start ? { id: m.start.id, slug: m.start.slug, step: null, verb: 'Start' } : null;
    const place = target && placeOf(m, target.id);
    if (!place) return null;
    const { part, mod, lesson } = place;
    const href = `#${formatHash({ view: 'lesson', slug: target.slug, step: target.step })}`;
    const where = target.step ? `step ${fmtInt(target.step)}` : lesson.minutes ? `${fmtInt(lesson.minutes)} min` : null;
    return h('a', { class: 'go-plate', href, 'data-continue': '', 'data-go': target.verb.toLowerCase() },
      h('span', { class: 'gp-plate' },
        h('span', { class: 'gp-verb' }, target.verb),
        h('span', { class: 'gp-where' }, `Part ${part.n}, module ${mod.id}: ${mod.title}`)),
      h('span', { class: 'gp-strip' },
        h('span', { class: 'ms-band' }, h('span', { class: 'ms-id' }, lesson.id)),
        h('span', { class: 'gp-t' }, lesson.title),
        where ? h('span', { class: 'gp-m' }, where) : null));
  }

  function filterBar() {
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
          if (again) again.focus({ preventScroll: true });
        },
      }, f.id === 'all' ? null : h('span', { class: 'tm', 'data-tier': f.id, 'aria-hidden': 'true' }), f.label, h('span', { class: 'n' }, fmtInt(n(f.id))))));
  }

  function listRow(l) {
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

  function lessonList(m) {
    const t = tier();
    const shown = allLessons(m).filter((l) => l.shown).length;
    return h('section', { class: 'list', 'aria-labelledby': 'list-t' },
      h('div', { class: 'list-head' },
        h('h2', { id: 'list-t' }, 'Every lesson'),
        filterBar(),
        h('p', { class: 'list-n', role: 'status' }, t === 'all'
          ? `Showing all ${plural(shown, 'lesson', 'lessons')}.`
          : `Showing ${plural(shown, `${TIER_LABEL[t]} lesson`, `${TIER_LABEL[t]} lessons`)}.`)),
      m.parts.map((p) => h('section', { class: 'part', 'aria-label': `Part ${p.n}: ${p.title}`, hidden: !p.shown },
        h('h3', null, h('span', { class: 'pn' }, `Part ${p.n}`), p.title),
        h('div', { class: 'mods' }, p.modules.map(listModule)))));
  }

  // A module of the list. Below 620 px it folds like a bay, to a button with the counts the
  // tier filter leaves; the current (or Start) module starts open.
  function listModule(mod) {
    const rowsId = `list-${mod.id}-rows`;
    const el = h('section', { class: 'mod', hidden: !mod.shown });
    const c = shownCounts(mod);
    const heading = foldHeading(el, {
      key: `list-${mod.id}`, open: mod.open, folds, controls: rowsId,
      label: () => [h('span', { class: 'mid' }, mod.id), ' ', mod.title],
      extra: h('span', { class: 'fold-n' }, `${plural(c.lessons, 'lesson', 'lessons')}, ${fmtInt(c.written)} written`),
    });
    el.append(h('h4', null, heading), h('ol', { class: 'rows', id: rowsId }, mod.lessons.map(listRow)));
    return el;
  }

  function drawHome(m) {
    const modules = m.parts.reduce((n, p) => n + p.modules.length, 0);
    const written = allLessons(m).filter((l) => l.available).length;
    clear(main).append(h('div', { class: 'home' },
      h('header', { class: 'home-head' },
        h('h1', { tabindex: '-1' }, index.title),
        h('p', { class: 'lead' },
          `${fmtInt(index.counts.lessons)} lessons on AI agents and the harness around them, in `
          + `${plural(m.parts.length, 'part', 'parts')} and ${plural(modules, 'module', 'modules')}. `
          + 'Each lesson is a strip on this board.'),
        h('p', { class: 'note' }, `${fmtInt(written)} of ${fmtInt(index.counts.lessons)} written so far. `
          + 'The rest are on the board so you can see where each one fits.'),
        goPlate(m)),
      createCourseMap(m, folds),
      lessonList(m)));
  }

  // ---- lesson ----
  // While the lesson loads, the head holds only its title. The lesson page fills in the
  // rest around this same heading, so it keeps its focus when the bundle arrives.
  function lessonHead(entry) {
    return h('header', { class: 'lhead' }, h('h1', { tabindex: '-1' }, entry.title));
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
    if (first) closeDrawer();
    setView('home');
    currentSlug = null;
    lessonBody = null;
    lessonTop = null;
    const m = model();
    drawCount(m);
    updateNav(m);
    drawHome(m);
    if (first) {
      window.scrollTo(0, 0);
      focusHeading();
    }
  }

  // Called once when a lesson starts loading and again when its bundle arrives. The second
  // call for the same lesson replaces only the body, so the heading and its focus stay.
  // renderInto(body, head) gets the head too, to fill in around the heading.
  function showLesson(entry, renderInto) {
    const first = view !== 'lesson' || currentSlug !== entry.slug || !lessonBody;
    if (first) closeDrawer();
    setView('lesson');
    currentSlug = entry.slug;
    const m = model();
    drawCount(m);
    updateNav(m);
    if (first) {
      lessonBody = h('div', { class: 'lbody' });
      lessonTop = lessonHead(entry);
      clear(main).append(h('article', { class: 'lesson', 'data-lesson-view': entry.id }, lessonTop, lessonBody));
      if (typeof renderInto === 'function') renderInto(lessonBody, lessonTop);
      window.scrollTo(0, 0);
      focusHeading();
      return;
    }
    const lost = lessonBody.contains(document.activeElement);
    clear(lessonBody);
    if (typeof renderInto === 'function') renderInto(lessonBody, lessonTop);
    if (lost) focusHeading();
  }

  function showError(message, onRetry) {
    const retry = h('button', { type: 'button', class: 'go', 'data-retry': '', onclick: () => onRetry && onRetry() }, 'Retry');
    const box = h('div', { class: 'alert', role: 'alert', 'data-error': '' },
      svg('svg', { class: 'alert-mark', viewBox: '0 0 20 20', 'aria-hidden': 'true', focusable: 'false' },
        svg('path', { d: 'M10 2 19 18H1Z' }), svg('path', { class: 'bang', d: 'M10 8v4.5M10 14.6v.4' })),
      h('div', null, h('p', { class: 'alert-t' }, message),
        h('p', null, 'Check the connection, then try again. The rest of the course still works from the Lessons button.'),
        onRetry ? retry : null));
    const active = document.activeElement;
    const ours = !active || active === document.body || main.contains(active);
    clear(lessonBody || main).append(box);
    if (onRetry && ours) retry.focus({ preventScroll: true });
  }

  function refreshProgress() {
    const m = model();
    drawCount(m);
    updateNav(m);
    if (view === 'home') drawHome(m);
  }

  buildNav(homeModel(index, store, 'all'));

  return { showHome, showLesson, showError, refreshProgress };
}
