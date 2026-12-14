// The course runtime's entry point: load the course index, build the shell, and route on
// the hash. A lesson's bundle is fetched when the lesson is opened, and its stage is
// mounted in "Watch it run". Every storage access goes through the store; window.__ahc
// exposes the store and the stage for checks from the console.
import { h, clear } from './core/dom.js';
import { parseHash, formatHash } from './core/router.js';
import { createStore } from './core/store.js';
import { createShell } from './shell/shell.js';
import { lessonBySlug, lessonRouteAction } from './shell/model.js';
import { compileRun } from './core/run.js';
import { createStage } from './lesson/stage.js';

const SECTIONS = [
  ['problem', 'The problem'],
  ['watch', 'Watch it run'],
  ['hood', 'Under the hood'],
  ['try', 'Try it'],
  ['production', 'In production'],
  ['frameworks', 'In the frameworks'],
  ['check', 'Check'],
  ['build', 'Build step'],
];

const app = document.getElementById('app');

function browserStorage() {
  try {
    return window.localStorage;
  } catch (e) {
    return null;
  }
}

const store = createStore(browserStorage());
window.__ahc = { store, stage: null };

function getJson(url) {
  return fetch(url).then((response) => {
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.json();
  });
}

function slugsOf(index) {
  const out = [];
  for (const part of index.parts) {
    for (const mod of part.modules) {
      for (const lesson of mod.lessons) if (lesson.available && lesson.slug) out.push(lesson.slug);
    }
  }
  return out;
}

// A step from the hash, kept within the lesson's steps (null for no step).
function clampStep(step, bundle) {
  const count = bundle && bundle.stage && Array.isArray(bundle.stage.steps) ? bundle.stage.steps.length : 0;
  return step && count ? Math.min(step, count) : null;
}

function hasSteps(bundle) {
  return Boolean(bundle && bundle.stage && Array.isArray(bundle.stage.steps) && bundle.stage.steps.length);
}

// The section HTML comes from the course's own build (Markdown rendered at build time).
// "Watch it run" is always drawn when the lesson has a stage, since the stage lives there.
function renderLesson(el, bundle) {
  const sections = bundle.sections || {};
  for (const [key, label] of SECTIONS) {
    const watch = key === 'watch' && hasSteps(bundle);
    if (!Object.hasOwn(sections, key) && !watch) continue;
    const prose = h('div', { class: 'prose' });
    prose.innerHTML = Object.hasOwn(sections, key) ? sections[key] : '';
    el.append(h('section', { class: 'lsec', 'data-section': key, 'aria-label': label }, h('h2', null, label), prose));
  }
}

function start(index) {
  const slugs = slugsOf(index);
  // The lesson on screen or loading: {slug, status: 'loading'|'ready'|'failed', step}, or
  // null on the home view. `step` is the latest step the hash asked for.
  let current = null;
  let ticket = 0;     // the latest load wins; older responses are dropped
  let stage = null;   // the stage of the lesson on screen
  const shell = createShell(app, {
    index,
    store,
    onNavigate(route) {
      location.hash = formatHash(route);
    },
  });

  // The stage owns the saved position from here on: it calls store.setLast on every step
  // change, the first one included.
  function mountStage(el, bundle, slug, step) {
    if (!hasSteps(bundle)) return;
    const watch = el.querySelector('[data-section="watch"]');
    stage = createStage(watch, { run: compileRun(bundle.stage), store, slug, initialStep: clampStep(step, bundle) || 1 });
    window.__ahc.stage = stage;
  }

  function dropStage() {
    if (stage) stage.destroy();
    stage = null;
    window.__ahc.stage = null;
  }

  function open(slug, step) {
    const entry = lessonBySlug(index, slug);
    const mine = ++ticket;
    dropStage();
    const load = { slug, status: 'loading', step };
    current = load;
    shell.showLesson(entry, (el) => el.append(h('p', { class: 'loading', 'aria-busy': 'true' }, 'Loading the lesson…')));
    getJson(entry.bundle)
      .then((bundle) => {
        if (mine !== ticket) return;
        load.status = 'ready';
        shell.showLesson(entry, (el) => {
          renderLesson(el, bundle);
          mountStage(el, bundle, slug, load.step);
        });
      })
      .catch(() => {
        if (mine !== ticket) return;
        dropStage();
        load.status = 'failed';
        shell.showError('This lesson did not load.', () => open(slug, load.step));
      });
  }

  function route() {
    const r = parseHash(location.hash, slugs);
    switch (lessonRouteAction(current, r)) {
      case 'home':
        ticket++;
        current = null;
        dropStage();
        shell.showHome();
        return;
      case 'step': {
        // A step change inside the lesson on screen: never rebuild the page. The stage
        // clamps a step past the end, and sets the hash itself, which lands here again
        // with the step it already shows.
        const want = r.step || 1;
        if (stage && want !== stage.step()) stage.goto(want);
        return;
      }
      case 'remember':
        current.step = r.step;
        return;
      default:
        open(r.slug, r.step);
    }
  }

  window.addEventListener('hashchange', route);
  route();
}

function boot() {
  clear(app).append(h('p', { class: 'boot', 'aria-busy': 'true' }, 'Loading the course…'));
  getJson('data/index.json')
    .then(start, () => {
      clear(app).append(h('div', { class: 'boot', role: 'alert' },
        h('p', null, 'The course data did not load.'),
        h('button', { type: 'button', class: 'go', onclick: boot }, 'Retry')));
    });
}

boot();
