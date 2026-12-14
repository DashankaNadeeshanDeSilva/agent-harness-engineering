// The course runtime's entry point: load the course index, build the shell, and route on
// the hash. A lesson's bundle is fetched when the lesson is opened. Every storage access
// goes through the store; window.__ahc exposes it for checks from the console.
import { h, clear } from './core/dom.js';
import { parseHash, formatHash } from './core/router.js';
import { createStore } from './core/store.js';
import { createShell } from './shell/shell.js';
import { lessonBySlug, lessonRouteAction } from './shell/model.js';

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
window.__ahc = { store };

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

// The section HTML comes from the course's own build (Markdown rendered at build time).
function renderLesson(el, bundle) {
  const sections = bundle.sections || {};
  for (const [key, label] of SECTIONS) {
    if (!Object.hasOwn(sections, key)) continue;
    const prose = h('div', { class: 'prose' });
    prose.innerHTML = sections[key];
    el.append(h('section', { class: 'lsec', 'data-section': key, 'aria-label': label }, h('h2', null, label), prose));
  }
}

function start(index) {
  const slugs = slugsOf(index);
  // The lesson on screen or loading: {slug, status: 'loading'|'ready'|'failed', step}, or
  // null on the home view. `step` is the latest step the hash asked for.
  let current = null;
  let ticket = 0;     // the latest load wins; older responses are dropped
  const shell = createShell(app, {
    index,
    store,
    onNavigate(route) {
      location.hash = formatHash(route);
    },
  });

  function open(slug, step) {
    const entry = lessonBySlug(index, slug);
    const mine = ++ticket;
    const load = { slug, status: 'loading', step };
    current = load;
    shell.showLesson(entry, (el) => el.append(h('p', { class: 'loading', 'aria-busy': 'true' }, 'Loading the lesson…')));
    getJson(entry.bundle)
      .then((bundle) => {
        if (mine !== ticket) return;
        load.status = 'ready';
        store.setLast(slug, clampStep(load.step, bundle));
        shell.showLesson(entry, (el) => renderLesson(el, bundle));
      })
      .catch(() => {
        if (mine !== ticket) return;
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
        shell.showHome();
        return;
      case 'step':
        // A step change inside the lesson on screen is the stage's job (Task 14).
        return;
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
