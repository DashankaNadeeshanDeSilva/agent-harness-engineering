// The stage: one or two renderers side by side, then the caption panel with the controls,
// the metrics strip and the what-changed list. A step player drives it. On every step
// change the renderers get the final state first; motion only follows a learner's move
// forward by one step, or a replay, and never with reduced motion.

import { h, svg, clear } from '../core/dom.js';
import { createPlayer, SPEEDS } from '../core/player.js';
import { formatHash } from '../core/router.js';
import { fmtInt } from '../core/format.js';
import { createSequence } from '../renderers/sequence.js';
import { createWindow } from '../renderers/window.js';
import { createCaption } from '../panels/caption.js';
import { createMetrics } from '../panels/metrics.js';
import { createChanged } from '../panels/changed.js';
import { createLedger } from '../panels/ledger.js';
import { createInspector } from '../panels/inspector.js';

// The build accepts exactly these names (RENDERERS in course/build/coursebuild/stage.py; a test holds them equal).
export const RENDERERS = { sequence: createSequence, window: createWindow };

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

function icon(d) {
  return svg('svg', { class: 'ico', viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d }));
}

const ICONS = {
  back: 'M10.5 3 5.5 8l5 5',
  next: 'M5.5 3l5 5-5 5',
  play: 'M4.5 2.5v11l9-5.5z',
  pause: 'M4 2.5h3v11H4zM9 2.5h3v11H9z',
  replay: 'M3.5 8a4.5 4.5 0 1 0 1.4-3.3M3.2 2.2v3h3',
};

// route: false makes a stage that keeps no position: it never calls store.setLast and never
// writes the hash. For a second stage on the page, such as a predict check's (Task 18).
export function createStage(el, { run, store, slug, initialStep = 1, controls = true, route = true, onStep } = {}) {
  const reducedQuery = typeof matchMedia === 'function' ? matchMedia(REDUCED) : null;
  let current = null;        // the Run on screen
  let player = null;
  let renderers = [];
  let metrics = null;
  let shown = null;          // 0-based index on screen
  let pending = null;        // flags for the next onChange, set by goto
  let destroyed = false;

  const views = h('div', { class: 'stage-views' });
  const capHost = h('div', { class: 'stage-cap' });
  const metricsHost = h('div', { class: 'stage-metrics' });
  const changedHost = h('div', { class: 'stage-changed' });
  const origin = h('p', { class: 'stage-origin', hidden: true });
  const caption = createCaption(capHost);
  const changed = createChanged(changedHost);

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
  let controlsEl = null;
  if (controls) {
    ui.back = h('button', { type: 'button', class: 'sbtn', 'data-ctl': 'back', onclick: () => player.back() },
      icon(ICONS.back), h('span', null, 'Back'));
    ui.next = h('button', { type: 'button', class: 'sbtn', 'data-ctl': 'next', onclick: () => player.next() },
      h('span', null, 'Next'), icon(ICONS.next));
    ui.playIcon = h('span', { class: 'ico-slot' });
    ui.playText = h('span', null, 'Play');
    ui.play = h('button', { type: 'button', class: 'sbtn', 'data-ctl': 'play', onclick: () => player.toggle() },
      ui.playIcon, ui.playText);
    ui.replay = h('button', { type: 'button', class: 'sbtn quiet', 'data-ctl': 'replay', onclick: () => player.replay() },
      icon(ICONS.replay), h('span', null, 'Replay step'));
    ui.speed = h('select', {
      'data-ctl': 'speed',
      onchange: () => {
        const s = Number(ui.speed.value);
        player.setSpeed(s);
        if (store) store.setPref('speed', s);
      },
    }, SPEEDS.map((s) => h('option', { value: String(s) }, `${s}×`)));
    ui.dots = h('ol', { class: 'dots', 'aria-label': 'Steps' });
    controlsEl = h('div', { class: 'stage-ctl', role: 'group', 'aria-label': 'Step controls' },
      h('div', { class: 'ctl-row' },
        ui.back, ui.play, ui.next,
        h('label', { class: 'speed' }, h('span', null, 'Speed'), ui.speed),
        ui.replay),
      ui.dots,
      h('p', { class: 'keys' },
        'While the stage is on screen: ', h('kbd', null, 'Left'), ' and ', h('kbd', null, 'Right'), ' step, ',
        h('kbd', null, 'Space'), ' plays or pauses, ', h('kbd', null, 'R'), ' replays, ',
        h('kbd', null, '1'), ' to ', h('kbd', null, '9'), ' jump.'));
  }

  const root = h('div', { class: 'stage', 'data-stage': '', 'data-step': '', 'data-keys': 'off' },
    views,
    h('div', { class: 'stage-deck' },
      h('div', { class: 'stage-main' }, capHost, controlsEl),
      h('div', { class: 'stage-side' }, metricsHost, changedHost)),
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

  function drawDots() {
    if (!ui.dots) return;
    clear(ui.dots).append(...current.steps.map((snap, i) => h('li', null,
      h('button', {
        type: 'button', class: 'dot', 'data-dot': i + 1,
        'aria-label': `Step ${fmtInt(i + 1)}: ${snap.name}`, title: `${fmtInt(i + 1)}. ${snap.name}`,
        onclick: () => goto(i + 1, { animate: true }),
      }, h('span', { class: 'dot-m', 'aria-hidden': 'true' })))));
  }

  function syncControls(state) {
    if (!controls) return;
    const last = count() - 1;
    ui.back.setAttribute('aria-disabled', String(state.index <= 0));
    ui.next.setAttribute('aria-disabled', String(state.index >= last));
    clear(ui.playIcon).append(icon(state.playing ? ICONS.pause : ICONS.play));
    ui.playText.textContent = state.playing ? 'Pause' : 'Play';
    ui.speed.value = String(state.speed);
    ui.dots.querySelectorAll('.dot').forEach((dot, i) => {
      if (i === state.index) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
      dot.setAttribute('data-state', i < state.index ? 'past' : i === state.index ? 'now' : 'future');
    });
  }

  function show(prevIndex, index, { animate, replay, speed }) {
    const snap = current.steps[index];
    const prev = replay ? current.steps[index - 1] || null : prevIndex === null ? null : current.steps[prevIndex] || null;
    const opts = { animate, speed, reduced: reduced() };
    for (const r of renderers) r.apply(prev, snap, opts);
    caption.update(snap, count());
    if (metrics) metrics.update(snap);
    changed.update(snap);
    syncBooks(snap);
    shown = index;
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
    events = new Map(current.steps.flatMap(s => s.events).map(e => [`e${e.seq}`, e]));
    if (inspected) closeInspector({ learner: false });
    const sides = h('div', { class: 'stage-row', 'data-count': '0' });
    renderers = [];
    for (const name of current.renderers || []) {
      const make = Object.hasOwn(RENDERERS, name) ? RENDERERS[name] : null;
      if (!make) {
        // A stage this version cannot draw says so, never an empty view; the rest still works.
        views.append(h('p', { class: 'stage-error', 'data-stage-error': '', role: 'note' },
          `This stage needs the renderer '${name}', which this version of the course does not have.`));
        continue;
      }
      const host = h('div', { class: 'stage-view', 'data-view-of': name });
      sides.append(host);
      renderers.push(make(host, current));
    }
    sides.setAttribute('data-count', String(renderers.length));
    views.append(sides);
    metrics = createMetrics(metricsHost, current.metricsDef);
    const note = Object.hasOwn(ORIGIN_NOTES, current.origin) ? ORIGIN_NOTES[current.origin] : null;
    clear(origin);
    if (note) origin.append(note);
    origin.hidden = !note;
    drawDots();
    player = createPlayer({ steps: current.steps, onChange });
    const saved = store ? store.pref('speed', 1) : 1;
    if (SPEEDS.includes(saved)) player.setSpeed(saved);
  }

  function unmount() {
    if (player) player.destroy();
    for (const r of renderers) r.destroy();
    renderers = [];
    if (metrics) metrics.destroy();
    metrics = null;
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
    changed.destroy();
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
    get player() {
      return player;
    },
    destroy,
  };
}
