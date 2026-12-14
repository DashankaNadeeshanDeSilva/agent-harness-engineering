// The lesson page as a briefing sheet beside the board: a section index, the head
// (breadcrumb, title with its Draft tag, summary, tier, minutes and steps, prerequisites),
// the terms box, the eight sections in order, the sources and the pager. The stage sits in
// its own column (pinned by lesson.css while "Watch it run", "Under the hood" and "Try it"
// are on screen) and its ledger in the sheet under "Watch it run". "Under the hood" holds
// the code listings, whose marked lines follow the step; "Try it" ends with the what-if.
// Section HTML comes from the build (Markdown with raw HTML disabled) and is the only
// markup set on the page; every other string is text. In-page moves (index, terms) are
// buttons and scrollIntoView: the hash belongs to the router. The head shows Done only
// while every current check item is answered right; finishing them calls onProgress.

import { h, svg } from '../core/dom.js';
import { fmtInt } from '../core/format.js';
import { compileRun } from '../core/run.js';
import { createStage } from './stage.js';
import { createCodeView } from './code-view.js';
import { createWhatIf } from './whatif.js';
import { createChecks } from './check-ui.js';
import { lessonStatus } from './checks.js';
import { prereqStatus, pager, lessonPlace, linkText, sectionList, stickyTop, SECTIONS } from './model.js';
import { markTerms } from './terms.js';

const TIER_LABEL = { core: 'Core', depth: 'Depth', specialist: 'Specialist' };

function hasSteps(bundle) {
  return Boolean(bundle && bundle.stage && Array.isArray(bundle.stage.steps) && bundle.stage.steps.length);
}

function plural(n, one, many) {
  return `${fmtInt(n)} ${n === 1 ? one : many}`;
}

function check() {
  return svg('svg', { class: 'ck', viewBox: '0 0 12 12', 'aria-hidden': 'true', focusable: 'false' },
    svg('path', { d: 'M2.2 6.4 5 9.2 9.8 3' }));
}

function tierMark(tier) {
  return h('span', { class: 'tier', 'data-tier': tier },
    h('span', { class: 'tm', 'aria-hidden': 'true' }), TIER_LABEL[tier] || tier);
}

function lessonLink(entry) {
  return h('a', { href: `#${entry.slug}` }, h('span', { class: 'pg-id' }, entry.id), ' ', entry.title);
}

// ---- head ----

function breadcrumb(bundle, index) {
  const place = lessonPlace(bundle, index);
  if (!place) return null;
  return h('nav', { class: 'crumbs', 'aria-label': 'Where this lesson sits' },
    h('ol', null,
      h('li', null, h('a', { href: '#home' }, `Part ${fmtInt(place.part.n)}: ${place.part.title}`)),
      h('li', null, `Module ${place.module.id}: ${place.module.title}`),
      h('li', { 'aria-current': 'page' }, `Lesson ${fmtInt(place.n)} of ${fmtInt(place.of)}`)));
}

// Done in the head follows the current items, not only the stored passed record.
function isDone(bundle, store) {
  return Boolean(store) && lessonStatus(bundle.checks || [], store.checksDone(bundle.id), store.isPassed(bundle.id)) === 'done';
}

function metaLine(bundle, store, steps) {
  return h('p', { class: 'lmeta', 'data-lesson-meta': '' },
    h('span', { class: 'lid' }, bundle.id),
    bundle.tier ? tierMark(bundle.tier) : null,
    bundle.minutes ? h('span', null, `${fmtInt(bundle.minutes)} min`) : null,
    steps ? h('span', null, plural(steps, 'step', 'steps')) : null,
    isDone(bundle, store) ? h('span', { class: 'done' }, check(), 'Done') : null);
}

function prereqList(bundle, index, store) {
  const list = prereqStatus(bundle, index, store);
  if (!list.length) return null;
  return h('div', { class: 'prereq', 'data-prereqs': '' },
    h('p', { class: 'prereq-l' }, 'Before this lesson'),
    h('ul', null, list.map((p) => {
      const name = `${p.id} ${p.title || ''}`.trim();
      let status;
      if (!p.available) status = h('span', { class: 'pq-s', 'data-status': 'unwritten' }, 'Not written yet');
      else if (p.passed) status = h('span', { class: 'pq-s done', 'data-status': 'passed' }, check(), 'Done');
      else status = h('span', { class: 'pq-s', 'data-status': 'open' }, 'Not done yet');
      return h('li', { 'data-prereq': p.id },
        p.available ? h('a', { href: `#${p.slug}` }, name) : h('span', null, name),
        status);
    })),
    h('p', { class: 'prereq-note' }, 'You can read this lesson first.'));
}

// The head goes around the title the shell already shows, so the heading keeps its focus.
// Each node is registered with `undo` as soon as it is placed.
function fillHead(head, title, bundle, index, store, steps, undo) {
  const crumbs = breadcrumb(bundle, index);
  if (crumbs) {
    head.insertBefore(crumbs, title);
    undo(() => crumbs.remove());
  }
  if (bundle.draft) {
    const gap = document.createTextNode(' ');
    const tag = h('span', { class: 'draft', 'data-draft': '' }, 'Draft');
    title.append(gap, tag);
    undo(() => { gap.remove(); tag.remove(); });
  }
  const after = [
    bundle.summary ? h('p', { class: 'lede' }, bundle.summary) : null,
    metaLine(bundle, store, steps),
    prereqList(bundle, index, store),
  ].filter(Boolean);
  head.append(...after);
  undo(() => { for (const node of after) node.remove(); });
}

// The head's meta line gains its Done mark when the lesson is finished on this page.
function markDone(head) {
  const meta = head.querySelector('[data-lesson-meta]');
  if (meta && !meta.querySelector('.done')) meta.append(h('span', { class: 'done' }, check(), 'Done'));
}

// ---- sections ----

// Scrolling follows the reader's motion setting.
function motion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

function kbd(text) {
  return h('kbd', null, text);
}

// One quiet line of buttons; the section in view carries aria-current="location".
function sectionIndex(list, nodeOf) {
  const buttons = list.map(([key, label]) => h('button', {
    type: 'button', 'data-section-link': key,
    onclick() {
      const sec = nodeOf(key);
      sec.scrollIntoView({ block: 'start', behavior: motion() });
      sec.querySelector('h2').focus({ preventScroll: true });
    },
  }, label));
  const nav = h('nav', { class: 'sindex', 'data-section-index': '', 'aria-label': 'Sections of this lesson' },
    h('ol', null, buttons.map((b) => h('li', null, b))));
  const seen = new Map();
  let io = null;
  if (typeof IntersectionObserver === 'function') {
    try {
      io = new IntersectionObserver((entries) => {
        for (const e of entries) seen.set(e.target, e.isIntersecting);
        const at = list.findIndex(([key]) => seen.get(nodeOf(key)));
        if (at < 0) return;
        buttons.forEach((b, i) => (i === at ? b.setAttribute('aria-current', 'location') : b.removeAttribute('aria-current')));
      }, { rootMargin: '-15% 0px -55% 0px' });
      for (const [key] of list) io.observe(nodeOf(key));
    } catch {
      io = null;
    }
  }
  return { nav, destroy: () => io && io.disconnect() };
}

function termsBox(terms) {
  if (!terms.length) return null;
  return h('aside', { class: 'terms-box', 'aria-labelledby': 'lsec-terms' },
    h('h2', { id: 'lsec-terms' }, 'Terms in this lesson'),
    h('dl', { class: 'terms' }, terms.map((t) => h('div', { 'data-term-def': t.term, tabindex: '-1' },
      h('dt', null, t.term), h('dd', null, t.definition)))));
}

function frameworkList(entries) {
  if (!entries.length) return null;
  const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return h('ul', { class: 'fw' }, sorted.map((f) => h('li', { 'data-framework': f.name },
    h('p', { class: 'fw-h' }, h('b', null, f.name), h('span', { class: 'fw-v' }, f.vendor)),
    h('p', { class: 'fw-t' }, f.text),
    h('p', { class: 'fw-a' }, `Read ${f.as_of}: `, h('a', { href: f.source, rel: 'noreferrer' }, linkText(f.source))))));
}

function sourceList(sources) {
  if (!sources.length) return null;
  return h('section', { class: 'lsec lsrc', 'data-sources': '', 'aria-labelledby': 'lsec-sources' },
    h('h2', { id: 'lsec-sources', tabindex: '-1' }, 'Sources'),
    h('ol', { class: 'src' }, sources.map((s) => h('li', null,
      h('span', { class: 'src-t' }, s.title), ' ',
      h('span', { class: 'src-m' }, `${s.org}, ${s.date}.`), ' ',
      h('a', { href: s.url, rel: 'noreferrer' }, linkText(s.url))))));
}

function pagerNav(bundle, index) {
  const p = pager(bundle, index);
  const items = [];
  if (p.prev) items.push(h('li', { class: 'pg-prev' }, h('span', { class: 'pg-l' }, 'Previous'), lessonLink(p.prev)));
  if (p.next) items.push(h('li', { class: 'pg-next' }, h('span', { class: 'pg-l' }, 'Next'), lessonLink(p.next)));
  if (p.nextCore && (!p.next || p.nextCore.id !== p.next.id)) {
    items.push(h('li', { class: 'pg-core' }, h('span', { class: 'pg-l' }, 'Next in the Core path'), lessonLink(p.nextCore)));
  }
  return h('nav', { class: 'pager', 'data-pager': '', 'aria-label': 'More lessons' },
    items.length ? h('ul', null, items) : h('p', { class: 'pg-none' }, 'No other lesson is written yet.'),
    h('p', { class: 'pg-home' }, h('a', { href: '#home' }, 'Course map')));
}

// ---- page ----

// The pinned stage's sticky top (lesson.css reads --pin-top), from the [data-stage] element's
// own height: under the index, or higher when the stage is taller than the viewport, so its
// caption is never below the screen.
export function pinStage(col, viewportH) {
  const stageEl = col.querySelector('[data-stage]');
  if (stageEl) col.style.setProperty('--pin-top', `${stickyTop(viewportH, stageEl.offsetHeight)}px`);
}

// Builds the page into `el` (and around the h1 in `head`). If anything throws on the way,
// what was already built is taken down again, the stage's key listener included, before
// the error goes on to the caller; so a retry starts from the shell's bare head.
export function renderLesson(el, { bundle, index, store, initialStep = 1, onProgress, head = null } = {}) {
  const undos = [];
  const undo = (fn) => undos.push(fn);
  let stage = null;

  function destroy() {
    stage = null;
    while (undos.length) undos.pop()();
  }

  try {
    stage = build(el, { bundle, index, store, initialStep, head, onProgress }, undo, (made) => { stage = made; });
  } catch (err) {
    destroy();
    throw err;
  }

  return {
    get stage() {
      return stage;
    },
    destroy,
  };
}

function build(el, { bundle, index, store, initialStep, head, onProgress }, undo, setStage) {
  const sections = bundle.sections || {};
  const steps = hasSteps(bundle) ? bundle.stage.steps.length : 0;

  let title = head ? head.querySelector('h1') : null;
  if (!head || !title) {
    title = h('h1', { tabindex: '-1' }, bundle.title);
    const own = h('header', { class: 'lhead' }, title);
    el.append(own);
    undo(() => own.remove());
    head = own;
  }
  fillHead(head, title, bundle, index, store, steps, undo);

  const hosts = {};
  const proses = [];
  const secs = {};
  for (const [key, label] of SECTIONS) {
    const headingId = `lsec-${key}`;
    const prose = h('div', { class: 'prose' });
    prose.innerHTML = Object.hasOwn(sections, key) ? sections[key] : '';
    proses.push(prose);
    hosts[key] = h('div', { class: 'lsec-x' });
    secs[key] = h('section', { class: 'lsec', 'data-section': key, 'aria-labelledby': headingId },
      h('h2', { id: headingId, tabindex: '-1' }, label), prose, hosts[key]);
  }
  const terms = bundle.terms || [];
  const sourcesNode = sourceList(bundle.sources || []);
  const boardCol = steps ? h('div', { class: 'board-col' }) : null;
  const ledgerHost = steps ? h('div', { class: 'lesson-ledger' }) : null;
  if (steps) {
    secs.watch.insertBefore(h('div', { class: 'watch-help' },
      h('p', null, 'The board is the harness at work: the rack is the context window it keeps, the dark slot is the model, the printer runs the tool. The stations a step uses are lit; the others dim.'),
      h('p', { class: 'keys' }, 'While the board is on screen: ', kbd('Left'), ' and ', kbd('Right'), ' step, ',
        kbd('Space'), ' plays or pauses, ', kbd('R'), ' replays, ', kbd('1'), ' to ', kbd('9'), ' jump.')), hosts.watch);
  }
  const placed = [secs.problem, termsBox(terms), secs.watch, boardCol, ledgerHost,
    secs.hood, secs.try, secs.production, secs.frameworks, secs.check, secs.build,
    sourcesNode, pagerNav(bundle, index)].filter(Boolean);
  el.append(...placed);
  undo(() => { for (const node of placed) node.remove(); });

  const idx = sectionIndex(sectionList(bundle), (key) => (key === 'sources' ? sourcesNode : secs[key]));
  head.before(idx.nav);
  undo(() => { idx.destroy(); idx.nav.remove(); });

  // The first use of each term, in reading order, leads to its definition.
  let left = terms;
  for (const prose of proses) {
    const marked = markTerms(prose, left);
    left = left.filter((t) => !marked.includes(t.term));
  }
  const onTerm = (e) => {
    const btn = e.target.closest && e.target.closest('button.term');
    const def = btn && [...el.querySelectorAll('[data-term-def]')].find((d) => d.getAttribute('data-term-def') === btn.getAttribute('data-term'));
    if (!def) return;
    def.scrollIntoView({ block: 'center', behavior: motion() });
    def.focus({ preventScroll: true });
  };
  el.addEventListener('click', onTerm);
  undo(() => el.removeEventListener('click', onTerm));

  const fw = frameworkList(bundle.frameworks || []);
  if (fw) hosts.frameworks.append(fw);

  // Code listings first: the stage reports its first step while it is being built.
  const views = [];
  for (const [id, block] of Object.entries(bundle.code || {})) {
    const view = createCodeView(hosts.hood, { id, ...block });
    views.push(view);
    undo(() => view.destroy());
  }

  // The check: a predict item builds its own small stage from the as-written run.
  const checks = createChecks(hosts.check, {
    items: bundle.checks || [],
    stage: steps ? bundle.stage : null,
    store,
    lessonId: bundle.id,
    onPassed() {
      markDone(head);
      if (typeof onProgress === 'function') onProgress();
    },
  });
  undo(() => checks.destroy());

  if (!steps) return null;

  // Each run is compiled once, so the stage's run plate knows a run it is given again.
  const variants = bundle.stage.variants || [];
  const runs = new Map();
  const runOf = (variantId) => {
    const key = variantId || '';
    if (!runs.has(key)) runs.set(key, compileRun(bundle.stage, variantId || null));
    return runs.get(key);
  };
  let run = runOf(null);
  const compare = variants.length ? { a: { label: 'As written', run }, b: { label: variants[0].label, run: runOf(variants[0].id) } } : null;
  // Each step also re-pins the stage now, so the offset never waits for the observer below.
  const pin = () => pinStage(boardCol, window.innerHeight);
  const follow = (n) => {
    for (const view of views) view.update(run && run.steps[n - 1]);
    pin();
  };
  const stage = createStage(boardCol, {
    run, store, slug: bundle.slug, initialStep, onStep: follow, compare, ledgerEl: ledgerHost, originEl: ledgerHost, keyHelp: false,
  });
  setStage(stage);
  undo(() => stage.destroy());

  // Re-pin when the stage changes size without a step (Compare runs, fonts) or the viewport does.
  pin();
  window.addEventListener('resize', pin);
  const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(pin) : null;
  if (sizes) sizes.observe(boardCol.querySelector('[data-stage]'));
  undo(() => {
    window.removeEventListener('resize', pin);
    if (sizes) sizes.disconnect();
  });

  // Switching run keeps the step on screen (setRun clamps it), so Compare and the board line up;
  // the stage's run plate says which run it is.
  if (variants.length) {
    const whatif = createWhatIf(hosts.try, {
      variants,
      onChoose(variantId) {
        run = runOf(variantId);
        stage.setRun(run);
      },
    });
    undo(() => whatif.destroy());
  }
  return stage;
}
