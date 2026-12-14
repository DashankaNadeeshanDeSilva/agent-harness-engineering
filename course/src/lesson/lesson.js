// The lesson page: the head (breadcrumb, title with its Draft tag, summary, the tier,
// minutes and steps line, prerequisites with their status), the eight sections in order,
// the sources and the pager. "Watch it run" holds the stage; "Under the hood" the code
// blocks, whose marked lines follow the stage's step; "Try it" the what-if switch.
// Section HTML comes from the build (Markdown with raw HTML disabled) and is the only
// markup set on the page; every other string is text. "Check" holds the check items;
// the head shows Done only while every current item is answered right (a lesson passed
// before a check was added does not), and finishing them tells the shell through onProgress.

import { h, svg } from '../core/dom.js';
import { fmtInt } from '../core/format.js';
import { compileRun } from '../core/run.js';
import { createStage } from './stage.js';
import { createCodeView } from './code-view.js';
import { createWhatIf } from './whatif.js';
import { createChecks } from './check-ui.js';
import { lessonStatus } from './checks.js';
import { prereqStatus, pager, hotLines, lessonPlace } from './model.js';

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
      h('li', null, `Part ${fmtInt(place.part.n)}: ${place.part.title}`),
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
        p.available ? h('a', { href: `#${p.slug}` }, name) : h('span', { class: 'pq-n' }, name),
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

function frameworkList(entries) {
  if (!entries.length) return null;
  return h('ul', { class: 'fw' }, entries.map((f) => h('li', { 'data-framework': f.name },
    h('p', { class: 'fw-h' }, h('b', null, f.name), h('span', { class: 'fw-v' }, f.vendor)),
    h('p', { class: 'fw-t' }, f.text),
    h('p', { class: 'fw-a' }, h('a', { href: f.source, rel: 'noreferrer' }, `As of ${f.as_of}`)))));
}

function sourceList(sources) {
  if (!sources.length) return null;
  return h('section', { class: 'lsec lsrc', 'data-sources': '', 'aria-labelledby': 'lsec-sources' },
    h('h2', { id: 'lsec-sources' }, 'Sources'),
    h('ol', { class: 'src' }, sources.map((s) => h('li', null,
      h('a', { href: s.url, rel: 'noreferrer' }, s.title),
      h('span', { class: 'src-m' }, `${s.org}, ${s.date}`)))));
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
  const nodes = SECTIONS.map(([key, label]) => {
    const headingId = `lsec-${key}`;
    const prose = h('div', { class: 'prose' });
    prose.innerHTML = Object.hasOwn(sections, key) ? sections[key] : '';
    const extra = h('div', { class: 'lsec-x' });
    hosts[key] = extra;
    return h('section', { class: 'lsec', 'data-section': key, 'aria-labelledby': headingId },
      h('h2', { id: headingId }, label), prose, extra);
  });
  const sourcesNode = sourceList(bundle.sources || []);
  const pagerNode = pagerNav(bundle, index);
  const placed = [...nodes, ...(sourcesNode ? [sourcesNode] : []), pagerNode];
  el.append(...placed);
  undo(() => { for (const node of placed) node.remove(); });

  const fw = frameworkList(bundle.frameworks || []);
  if (fw) hosts.frameworks.append(fw);

  // Code views first: the stage reports its first step while it is being built.
  const views = [];
  for (const [id, block] of Object.entries(bundle.code || {})) {
    const view = createCodeView(hosts.hood, { id, ...block });
    views.push({ id, view });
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
  const runNote = h('p', { class: 'run-note', hidden: true });
  hosts.watch.append(runNote);
  const follow = (n) => {
    const snap = run && run.steps[n - 1];
    for (const { id, view } of views) view.highlight(hotLines(snap, id));
  };
  const stage = createStage(hosts.watch, { run, store, slug: bundle.slug, initialStep, onStep: follow, compare });
  setStage(stage);
  undo(() => stage.destroy());

  if (variants.length) {
    const whatif = createWhatIf(hosts.try, {
      variants,
      onChoose(variantId) {
        run = runOf(variantId);
        stage.setRun(run);
        stage.goto(1);   // setRun keeps the step it was on; a new run starts at step 1
        const v = variants.find((x) => x.id === variantId);
        runNote.hidden = !v;
        runNote.textContent = v ? `Showing the what-if “${v.label}” from Try it.` : '';
      },
    });
    undo(() => whatif.destroy());
  }
  return stage;
}
