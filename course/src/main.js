// The course runtime's entry point: load the course index, build the shell, and route on
// the hash. A lesson's bundle is fetched when the lesson is opened and drawn by the lesson
// page, which mounts the stage in "Watch it run". Every storage access goes through the
// store; window.__ahc exposes the store and the stage for checks from the console.
import { h, clear } from './core/dom.js';
import { parseHash, formatHash } from './core/router.js';
import { createStore } from './core/store.js';
import { createShell } from './shell/shell.js';
import { lessonBySlug, lessonRouteAction } from './shell/model.js';
import { renderLesson } from './lesson/lesson.js';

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

function start(index) {
  const slugs = slugsOf(index);
  // The lesson on screen or loading: {slug, status: 'loading'|'ready'|'failed', step}, or
  // null on the home view. `step` is the latest step the hash asked for.
  let current = null;
  let ticket = 0;     // the latest load wins; older responses are dropped
  let page = null;    // the lesson page on screen: {stage, destroy()}
  let stage = null;   // its stage; a what-if switch keeps the same stage
  const shell = createShell(app, {
    index,
    store,
    onNavigate(route) {
      location.hash = formatHash(route);
    },
  });

  // The stage owns the saved position from here on: it calls store.setLast on every step
  // change, the first one included.
  function mountPage(el, head, bundle, step) {
    page = renderLesson(el, {
      bundle, index, store, head,
      initialStep: clampStep(step, bundle) || 1,
      onProgress: () => shell.refreshProgress(),
    });
    stage = page.stage;
    window.__ahc.stage = stage;
  }

  function dropPage() {
    if (page) page.destroy();
    page = null;
    stage = null;
    window.__ahc.stage = null;
  }

  function open(slug, step) {
    const entry = lessonBySlug(index, slug);
    const mine = ++ticket;
    dropPage();
    const load = { slug, status: 'loading', step };
    current = load;
    shell.showLesson(entry, (el) => el.append(h('p', { class: 'loading', 'aria-busy': 'true' }, 'Loading the lesson…')));
    getJson(entry.bundle)
      .then((bundle) => {
        if (mine !== ticket) return;
        load.status = 'ready';
        shell.showLesson(entry, (el, head) => mountPage(el, head, bundle, load.step));
      })
      .catch(() => {
        if (mine !== ticket) return;
        dropPage();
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
        dropPage();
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
