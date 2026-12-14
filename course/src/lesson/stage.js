// The stage, top to bottom: the run plate and the named step chips; the renderers (or, with
// Compare runs on, two flat racks); the controls; the caption; the ledger; the origin note.
// The board carries the metrics. A step player drives it. On every step change the renderers
// get the final state first; motion only follows a learner's move forward by one step, or a
// replay, and never with reduced motion.

import { h, svg, clear } from '../core/dom.js';
import { createPlayer, SPEEDS } from '../core/player.js';
import { formatHash } from '../core/router.js';
import { fmtInt } from '../core/format.js';
import { createBoard } from '../renderers/board.js';
import { createCaption } from '../panels/caption.js';
import { createCompare } from '../panels/compare.js';
import { createLedger } from '../panels/ledger.js';
import { createInspector } from '../panels/inspector.js';

// The build accepts exactly these names (RENDERERS in course/build/coursebuild/stage.py; a test holds them equal).
export const RENDERERS = { board: createBoard };

// The note under the stage, by the run's origin. Recorded and live runs have none yet.
export const ORIGIN_NOTES = {
  'hand-written': 'Example run. The model\'s replies were written by hand. The harness steps are real output '
    + 'from the companion code. Token counts are estimates at four characters per token.',
  authored: 'Example run, written by hand for this lesson. Some or all of its steps did not come from the '
    + 'companion code, and their numbers are examples.',
};
const REDUCED = '(prefers-reduced-motion: reduce)';

// Stage keys act only when focus is inside the stage or at least this share of its view is
// on screen; otherwise the page keeps them, so Space scrolls.
export const KEYS_MIN_VISIBLE = 0.3;

export function keysLive({ focusInside, ratio }) {
  return Boolean(focusInside) || ratio >= KEYS_MIN_VISIBLE;
}

// '1'..'9' -> a 0-based step index within count, else null.
export function stepFromKey(key, count) {
  if (typeof key !== 'string' || !/^[1-9]$/.test(key)) return null;
  const index = Number(key) - 1;
  return index < count ? index : null;
}

function tagOf(target) {
  return target && typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
}

function inFormField(target) {
  const tag = tagOf(target);
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || Boolean(target && target.isContentEditable);
}

// Roles whose element acts on Space by itself, or scrolls the page as the browser does.
const SPACE_ROLES = new Set(['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'option']);

// Focused links and controls: leave Space to them, so they are pressed once and a link
// keeps the browser's own Space.
function pressable(target) {
  const tag = tagOf(target);
  const role = target && typeof target.getAttribute === 'function' ? target.getAttribute('role') : null;
  const link = tag === 'A' && typeof target.hasAttribute === 'function' && target.hasAttribute('href');
  return tag === 'BUTTON' || tag === 'SUMMARY' || link || SPACE_ROLES.has(role);
}

// The focused element itself needs its own keys, such as a focusable horizontal scroller.
// Only the target, not its ancestors: a row button inside a scroller still steps the stage.
function ownsKeys(target) {
  return Boolean(target && typeof target.hasAttribute === 'function' && target.hasAttribute('data-own-keys'));
}

// What a keydown asks of the stage, or null to leave the key to the page. Any modifier
// leaves the key to the browser (Shift+Space scrolls up, Shift+Arrow selects), and so does
// focus in a form field or on an element with data-own-keys. A held Space toggles once; its repeats
// are 'hold', taken so the page does not scroll.
export function keyCommand(e, count) {
  if (!e || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return null;
  if (inFormField(e.target) || ownsKeys(e.target)) return null;
  switch (e.key) {
    case 'ArrowRight': return { type: 'next' };
    case 'ArrowLeft': return { type: 'back' };
    case ' ':
      if (pressable(e.target)) return null;
      return e.repeat ? { type: 'hold' } : { type: 'toggle' };
    case 'r':
    case 'R': return e.repeat ? null : { type: 'replay' };
    default: {
      const index = stepFromKey(e.key, count);
      return index === null ? null : { type: 'goto', index };
    }
  }
}

export function shouldAnimate(prevIndex, nextIndex, { replay = false, learner = false, reduced = false } = {}) {
  if (reduced) return false;
  return replay || (learner && nextIndex === prevIndex + 1);
}

// The step chips: each step's place against the one on screen, and the one just left.
export function stepChips(count, index, leftIndex) {
  return Array.from({ length: count }, (_, i) => ({
    n: i + 1,
    state: i < index ? 'past' : i === index ? 'now' : 'future',
    left: i === leftIndex && i !== index,
  }));
}

function icon(d) {
  return svg('svg', { class: 'ico', viewBox: '0 0 20 20', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d }));
}

const ICONS = {
  back: 'M12.5 5 7.5 10l5 5',
  next: 'M7.5 5l5 5-5 5',
  play: 'M7 4.8v10.4L15.5 10z',
  pause: 'M7.5 5v10M12.5 5v10',
  replay: 'M5 10a5 5 0 1 0 1.6-3.7M5 4.5v2.8h2.8',
};

let made = 0;   // a unique name for each stage's speed radios

// route: false makes a stage that keeps no position: it never calls store.setLast and never
// writes the hash. `registry` maps renderer names to their makers; tests pass a stub.
// compare: { a: { label, run }, b: { label, run } } or null. With controls, it adds Compare runs.
export function createStage(el, { run, store, slug, initialStep = 1, controls = true, route = true, onStep, compare = null, registry = RENDERERS } = {}) {
  const reducedQuery = typeof matchMedia === 'function' ? matchMedia(REDUCED) : null;
  const firstRun = run;
  let current = null;        // the Run on screen
  let player = null;
  let renderers = [];
  let hosts = [];            // the renderers' hosts, hidden while Compare runs is on
  let shown = null;          // 0-based index on screen
  let left = null;           // 0-based index of the step just left
  let pending = null;        // flags for the next onChange, set by goto
  let destroyed = false;

  const views = h('div', { class: 'stage-views' });
  const capHost = h('div', { class: 'stage-cap' });
  const origin = h('p', { class: 'stage-origin', hidden: true });
  const caption = createCaption(capHost);

  // ---- Compare runs: two flat racks in place of the renderers, in the same view ----
  const comparable = Boolean(controls && compare && compare.a && compare.b);
  const cmpHost = comparable ? h('div', { class: 'stage-compare', 'data-compare': '', hidden: true }) : null;
  const cmp = comparable ? createCompare(cmpHost) : null;
  let comparing = false;

  // ---- ledger and inspector: the text form of the stage, and the event behind a row ----
  // The inspector stays open while its event is in the ledger; a step back past that event,
  // or a new run, closes it. Focus inside it then moves to the ledger, never to the page.
  const ledgerHost = h('div', { class: 'stage-ledger' });
  const inspHost = h('div', { class: 'stage-insp' });
  const books = h('div', { class: 'stage-books', onkeydown: onBooksKey }, ledgerHost, inspHost);
  const inspector = createInspector(inspHost, { onClose: () => closeInspector() });
  const ledger = createLedger(ledgerHost, { onSelect: inspect, controls: inspector.id });
  let events = new Map();    // eventId -> event, for the run on screen
  let inspected = null;      // the eventId the inspector shows

  // ---- controls ----
  const ui = {};
  let topEl = null;
  let controlsEl = null;
  if (controls) {
    const tb = (ctl, label, d, onclick) => h('button', { type: 'button', class: 'tb', 'data-ctl': ctl, 'aria-label': label, onclick }, icon(d));
    ui.back = tb('back', 'Back', ICONS.back, () => player.back());
    ui.play = tb('play', 'Play', ICONS.play, () => player.toggle());
    ui.next = tb('next', 'Next', ICONS.next, () => player.next());
    ui.replay = tb('replay', 'Replay step', ICONS.replay, () => player.replay());
    ui.segs = h('div', { class: 'segs', 'aria-hidden': 'true' });
    ui.scrub = h('input', {
      type: 'range', class: 'scrub', 'data-ctl': 'scrub', min: '1', max: '1', step: '1', value: '1', 'aria-label': 'Step',
      oninput: () => goto(Number(ui.scrub.value), { animate: true }),
    });
    ui.rail = h('div', { class: 'rail' }, ui.segs, ui.scrub);
    const name = `stage-speed-${++made}`;
    ui.speeds = SPEEDS.map((sp) => [sp, h('input', {
      type: 'radio', name, value: String(sp),
      onchange: () => {
        player.setSpeed(sp);
        if (store) store.setPref('speed', sp);
      },
    })]);
    ui.speed = h('fieldset', { class: 'speed', 'data-ctl': 'speed' }, h('legend', { class: 'vh' }, 'Speed'),
      ui.speeds.map(([sp, input]) => h('label', null, input, `${sp}×`)));
    ui.compare = comparable
      ? h('button', { type: 'button', class: 'toggle', 'aria-pressed': 'false', 'data-compare-toggle': '', onclick: toggleCompare }, 'Compare runs')
      : null;
    ui.chips = h('ol', { class: 'chips', 'aria-label': 'Steps' });
    ui.plateName = h('span', { class: 'rp-name' });
    ui.plate = h('p', { class: 'run-plate', 'data-run-plate': '' }, h('span', { class: 'rp-k' }, 'Run'), ' ', ui.plateName);
    topEl = h('div', { class: 'stage-top' }, ui.plate, ui.chips);
    controlsEl = h('div', { class: 'stage-ctl' },
      h('div', { class: 'controls' },
        h('div', { class: 'transport', role: 'group', 'aria-label': 'Step controls' }, ui.back, ui.play, ui.next, ui.replay),
        ui.rail, ui.speed, ui.compare),
      h('p', { class: 'keys' },
        'While the stage is on screen: ', h('kbd', null, 'Left'), ' and ', h('kbd', null, 'Right'), ' step, ',
        h('kbd', null, 'Space'), ' plays or pauses, ', h('kbd', null, 'R'), ' replays, ',
        h('kbd', null, '1'), ' to ', h('kbd', null, '9'), ' jump.'));
  }

  const root = h('div', { class: 'stage', 'data-stage': '', 'data-step': '', 'data-keys': 'off' },
    topEl,
    views,
    controlsEl,
    capHost,
    books,
    origin);
  el.append(root);

  // ---- the key rule: how much of the view is on screen ----
  // Without IntersectionObserver the ratio stays 0, so keys act only with focus inside.
  let ratio = 0;
  let observer = null;

  // An observer that cannot be made is treated as no observer: the ratio stays 0.
  function watchView() {
    if (!controls || typeof IntersectionObserver !== 'function') return;
    try {
      observer = new IntersectionObserver((entries) => {
        for (const entry of entries) if (entry.target === views) ratio = entry.intersectionRatio;
        root.setAttribute('data-keys', ratio >= KEYS_MIN_VISIBLE ? 'on' : 'off');
      }, { threshold: [0, KEYS_MIN_VISIBLE, 1] });
      observer.observe(views);
    } catch {
      if (observer) observer.disconnect();
      observer = null;
    }
  }

  function rowButton(id) {
    return id ? ledgerHost.querySelector(`[data-ledger-row="${id}"] .lg-open`) : null;
  }

  function inspect(id) {
    if (id === inspected) {
      closeInspector();       // the open row's own button closes it again
      return;
    }
    const event = events.get(id);
    if (!event) return;
    inspected = id;
    ledger.select(id);
    inspector.show(event);
    inspector.focus();
  }

  // Close. When the learner closed it, or focus was in it, focus goes back to the row that
  // opened it, or to the ledger when that row is gone; otherwise focus is left where it is.
  function closeInspector({ learner = true } = {}) {
    const id = inspected;
    const hadFocus = learner || inspector.contains(document.activeElement);
    inspected = null;
    inspector.hide();
    ledger.select(null);
    if (!hadFocus) return;
    const row = rowButton(id);
    if (row) row.focus();
    else ledgerHost.querySelector('[data-ledger]').focus();
  }

  function onBooksKey(e) {
    if (e.key !== 'Escape' || e.defaultPrevented || !inspected || !ledgerHost.contains(e.target)) return;
    e.preventDefault();
    closeInspector();
  }

  // After a step change: the ledger shows this step's rows; an inspected row that is gone closes.
  function syncBooks(snap) {
    const hadFocus = ledgerHost.contains(document.activeElement);
    ledger.update(snap);
    if (inspected && !snap.ledger.some(r => r.eventId === inspected)) closeInspector({ learner: false });
    if (hadFocus && !ledgerHost.contains(document.activeElement)) ledgerHost.querySelector('[data-ledger]').focus();
  }

  function reduced() {
    return Boolean(reducedQuery && reducedQuery.matches);
  }

  function count() {
    return current.steps.length;
  }

  // Once per run: one chip per step (a link to its route, so it can be opened or copied), one
  // scrubber segment per step, and the run plate.
  function drawSteps() {
    if (!controls) return;
    ui.chipLinks = current.steps.map((snap, i) => h('a', {
      class: 'chip', 'data-step-chip': i + 1, href: '#' + formatHash({ view: 'lesson', slug, step: i + 1 }),
      onclick: (e) => {
        // A click with a modifier or another button opens the link as the browser does.
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        goto(i + 1, { animate: true });
      },
    }, h('span', { class: 'chip-n' }, fmtInt(i + 1)), h('span', { class: 'chip-t' }, snap.name)));
    clear(ui.chips).append(...ui.chipLinks.map((a) => h('li', null, a)));
    ui.segList = current.steps.map(() => h('span', { class: 'seg' }));
    clear(ui.segs).append(...ui.segList);
    ui.scrub.setAttribute('max', String(count()));
    ui.rail.setAttribute('style', `--n: ${count()}`);
    const label = runLabel(current);
    clear(ui.plateName).append(label || '');
    ui.plate.hidden = !label;
  }

  // The label of the run on screen: a run from compare by its own label, the stage's first run
  // as written; any other run has no plate.
  function runLabel(r) {
    if (comparable && r === compare.b.run) return compare.b.label;
    if (comparable && r === compare.a.run) return compare.a.label;
    return r === firstRun ? 'As written' : null;
  }

  function syncControls(state) {
    if (!controls) return;
    const last = count() - 1;
    ui.back.setAttribute('aria-disabled', String(state.index <= 0));
    ui.next.setAttribute('aria-disabled', String(state.index >= last));
    clear(ui.play).append(icon(state.playing ? ICONS.pause : ICONS.play));
    ui.play.setAttribute('aria-label', state.playing ? 'Pause' : 'Play');
    for (const [sp, input] of ui.speeds) input.checked = sp === state.speed;
  }

  // The chips, the scrubber and its segments follow the step on screen.
  function syncSteps(index) {
    if (!controls) return;
    const n = index + 1;
    for (const c of stepChips(count(), index, left)) {
      const a = ui.chipLinks[c.n - 1];
      if (c.state === 'now') a.setAttribute('aria-current', 'step');
      else a.removeAttribute('aria-current');
      a.toggleAttribute('data-left', c.left);
      a.setAttribute('data-state', c.state);
      ui.segList[c.n - 1].setAttribute('data-state', c.state);
    }
    ui.scrub.value = String(n);
    ui.scrub.setAttribute('aria-valuetext', `Step ${fmtInt(n)} of ${fmtInt(count())}: ${current.steps[index].name}`);
    keepChipInView(ui.chipLinks[index]);
  }

  // Scrolls the chip row sideways, never the page, so the current chip is in view.
  function keepChipInView(a) {
    const row = ui.chips;
    if (typeof row.scrollTo !== 'function' || !a.parentElement) return;
    const start = a.parentElement.offsetLeft;
    const end = start + a.parentElement.offsetWidth;
    if (start >= row.scrollLeft && end <= row.scrollLeft + row.clientWidth) return;
    row.scrollTo({ left: Math.max(0, start - 24), behavior: reduced() ? 'auto' : 'smooth' });
  }

  // Both runs at the step on screen, each clamped to its own length.
  function syncCompare(index) {
    if (!comparing) return;
    const at = (r) => r.steps[Math.min(index, r.steps.length - 1)];
    cmp.update({ label: compare.a.label, snap: at(compare.a.run) }, { label: compare.b.label, snap: at(compare.b.run) }, index + 1);
  }

  // While on, the renderers' hosts are hidden; they still get every step, set and not animated.
  function toggleCompare() {
    comparing = !comparing;
    ui.compare.setAttribute('aria-pressed', String(comparing));
    cmpHost.toggleAttribute('hidden', !comparing);
    for (const host of hosts) host.toggleAttribute('hidden', comparing);
    if (shown !== null) syncCompare(shown);
  }

  function show(prevIndex, index, { animate, replay, speed }) {
    const snap = current.steps[index];
    const prev = replay ? current.steps[index - 1] || null : prevIndex === null ? null : current.steps[prevIndex] || null;
    const opts = { animate: animate && !comparing, speed, reduced: reduced() };
    for (const r of renderers) r.apply(prev, snap, opts);
    caption.update(snap, count());
    syncBooks(snap);
    if (shown !== null && shown !== index) left = shown;
    shown = index;
    syncSteps(index);
    syncCompare(index);
    const n = index + 1;
    root.setAttribute('data-step', String(n));
    if (route && store) store.setLast(slug, n);
    if (route && typeof location !== 'undefined') {
      // Replace the history entry, so stepping adds none: Back leaves the lesson.
      const hash = '#' + formatHash({ view: 'lesson', slug, step: n });
      if (location.hash !== hash) location.replace(hash);
    }
    if (typeof onStep === 'function') onStep(n);
  }

  function onChange(state, reason) {
    const flags = pending || {};
    pending = null;
    syncControls(state);
    if (reason === 'pause' || reason === 'speed') return;
    if (reason === 'play' && state.index === shown) return;
    const replay = reason === 'replay';
    const learner = reason === 'next' || reason === 'auto' || reason === 'play' || Boolean(flags.learner);
    const prevIndex = shown;
    const animate = shouldAnimate(prevIndex === null ? -2 : prevIndex, state.index, { replay, learner, reduced: reduced() });
    show(prevIndex, state.index, { animate, replay, speed: state.speed });
  }

  function mount(nextRun) {
    current = nextRun;
    shown = null;
    left = null;
    events = new Map(current.steps.flatMap(s => s.events).map(e => [`e${e.seq}`, e]));
    if (inspected) closeInspector({ learner: false });
    const sides = h('div', { class: 'stage-row', 'data-count': '0' });
    renderers = [];
    for (const name of current.renderers || []) {
      const make = Object.hasOwn(registry, name) ? registry[name] : null;
      if (!make) {
        // A stage this version cannot draw says so, never an empty view; the rest still works.
        views.append(h('p', { class: 'stage-error', 'data-stage-error': '', role: 'note' },
          `This stage needs the renderer '${name}', which this version of the course does not have.`));
        continue;
      }
      const host = h('div', { class: 'stage-view', 'data-view-of': name, hidden: comparing });
      hosts.push(host);
      sides.append(host);
      renderers.push(make(host, current));
    }
    sides.setAttribute('data-count', String(renderers.length));
    views.append(sides);
    if (cmpHost) views.append(cmpHost);
    const note = Object.hasOwn(ORIGIN_NOTES, current.origin) ? ORIGIN_NOTES[current.origin] : null;
    clear(origin);
    if (note) origin.append(note);
    origin.hidden = !note;
    drawSteps();
    player = createPlayer({ steps: current.steps, onChange });
    const saved = store ? store.pref('speed', 1) : 1;
    if (SPEEDS.includes(saved)) player.setSpeed(saved);
  }

  function unmount() {
    if (player) player.destroy();
    for (const r of renderers) r.destroy();
    renderers = [];
    hosts = [];
    clear(views);
  }

  function goto(stepNumber, { animate = false } = {}) {
    if (destroyed || !count()) return;
    pending = { learner: Boolean(animate) };
    player.goto(Math.trunc(Number(stepNumber)) - 1);
    pending = null;
  }

  function step() {
    return shown === null ? null : shown + 1;
  }

  function setRun(nextRun) {
    if (destroyed) return;
    const keep = step() || 1;
    unmount();
    mount(nextRun);
    goto(keep);
  }

  function act(cmd) {
    switch (cmd.type) {
      case 'next': player.next(); break;
      case 'back': player.back(); break;
      case 'toggle': player.toggle(); break;
      case 'replay': player.replay(); break;
      case 'goto': goto(cmd.index + 1, { animate: true }); break;
      default: break;
    }
  }

  function onKey(e) {
    if (e.defaultPrevented || !count()) return;
    if (!keysLive({ focusInside: root.contains(e.target), ratio })) return;
    const cmd = keyCommand(e, count());
    if (!cmd) return;
    e.preventDefault();
    act(cmd);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (controls) document.removeEventListener('keydown', onKey);
    if (observer) observer.disconnect();
    observer = null;
    unmount();
    caption.destroy();
    if (cmp) cmp.destroy();
    ledger.destroy();
    inspector.destroy();
    root.remove();
  }

  // A stage that fails to show its first step leaves nothing behind: no DOM, no timer and
  // no document listener. The listener is added only once the first step is on screen.
  try {
    mount(run);
    goto(initialStep);
  } catch (err) {
    destroy();
    throw err;
  }
  if (controls) {
    watchView();
    document.addEventListener('keydown', onKey);
  }

  return {
    goto,
    step,
    setRun,
    get run() {
      return current;
    },
    get player() {
      return player;
    },
    destroy,
  };
}
