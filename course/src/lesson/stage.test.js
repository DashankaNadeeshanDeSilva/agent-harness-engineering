import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RENDERERS, ORIGIN_NOTES, KEYS_MIN_VISIBLE, stepFromKey, keyCommand, keysLive, shouldAnimate, createStage, stepChips } from './stage.js';
import { compileRun } from '../core/run.js';
import { createBoard } from '../renderers/board.js';

test('stepFromKey', () => {
  assert.deepEqual(['1', '9', '0', 'a'].map(k => stepFromKey(k, 9)), [0, 8, null, null]);
  assert.equal(stepFromKey('9', 5), null);
});

test('stepFromKey takes one digit only', () => {
  assert.deepEqual(['12', '', ' ', '5'].map(k => stepFromKey(k, 9)), [null, null, null, 4]);
});

test('the registry holds only the board', () => {
  assert.deepEqual(Object.keys(RENDERERS), ['board']);
  assert.equal(RENDERERS.board, createBoard);
});

const BUTTON = { tagName: 'BUTTON' };
const BODY = { tagName: 'BODY' };

function key(k, extra = {}) {
  return keyCommand({ key: k, target: BODY, ...extra }, 9);
}

test('keys map to player commands', () => {
  assert.deepEqual(key('ArrowRight'), { type: 'next' });
  assert.deepEqual(key('ArrowLeft'), { type: 'back' });
  assert.deepEqual(key(' '), { type: 'toggle' });
  assert.deepEqual(key('r'), { type: 'replay' });
  assert.deepEqual(key('3'), { type: 'goto', index: 2 });
  assert.equal(key('x'), null);
  assert.equal(key('0'), null);
});

test('no keys inside a form field', () => {
  for (const target of [{ tagName: 'INPUT' }, { tagName: 'SELECT' }, { tagName: 'TEXTAREA' }, { tagName: 'DIV', isContentEditable: true }]) {
    assert.equal(keyCommand({ key: 'ArrowRight', target }, 9), null);
  }
});

test('no keys with a modifier, so browser shortcuts keep working', () => {
  assert.equal(key('r', { metaKey: true }), null);
  assert.equal(key('ArrowLeft', { altKey: true }), null);
  assert.equal(key('ArrowRight', { ctrlKey: true }), null);
});

test('no keys with Shift held: Shift+Space scrolls up and Shift+Arrow selects text', () => {
  assert.equal(key(' ', { shiftKey: true }), null);
  assert.equal(key('ArrowRight', { shiftKey: true }), null);
  assert.equal(key('ArrowLeft', { shiftKey: true }), null);
  assert.equal(key('R', { shiftKey: true }), null);
});

// Fake elements. Only the owner itself carries data-own-keys; a row inside it does not,
// though its closest('[data-own-keys]') finds the owner.
const OWNER = { tagName: 'DIV', hasAttribute: (n) => n === 'data-own-keys', closest: (sel) => (sel === '[data-own-keys]' ? OWNER : null) };
function insideOwner(tagName) {
  return { tagName, hasAttribute: () => false, closest: (sel) => (sel === '[data-own-keys]' ? OWNER : null) };
}
const OUTSIDE = { tagName: 'DIV', hasAttribute: () => false, closest: () => null };

test('keys on the focused element that carries data-own-keys are left to the browser', () => {
  for (const k of ['ArrowLeft', 'ArrowRight', ' ', 'r', '3']) {
    assert.equal(keyCommand({ key: k, target: OWNER }, 9), null, k);
  }
  assert.equal(keyCommand({ key: ' ', repeat: true, target: OWNER }, 9), null);
});

test('a target merely inside a data-own-keys element gets the stage commands', () => {
  const row = insideOwner('BUTTON');
  assert.deepEqual(keyCommand({ key: 'ArrowRight', target: row }, 9), { type: 'next' });
  assert.deepEqual(keyCommand({ key: 'ArrowLeft', target: row }, 9), { type: 'back' });
  assert.deepEqual(keyCommand({ key: 'r', target: row }, 9), { type: 'replay' });
  assert.deepEqual(keyCommand({ key: '3', target: row }, 9), { type: 'goto', index: 2 });
  assert.equal(keyCommand({ key: ' ', target: row }, 9), null);   // the button's own Space, as before
  assert.deepEqual(keyCommand({ key: ' ', target: insideOwner('SPAN') }, 9), { type: 'toggle' });
});

test('keys outside any data-own-keys element behave as before', () => {
  assert.deepEqual(keyCommand({ key: 'ArrowRight', target: OUTSIDE }, 9), { type: 'next' });
  assert.deepEqual(keyCommand({ key: 'ArrowLeft', target: OUTSIDE }, 9), { type: 'back' });
  assert.deepEqual(keyCommand({ key: ' ', target: OUTSIDE }, 9), { type: 'toggle' });
  assert.deepEqual(keyCommand({ key: 'r', target: OUTSIDE }, 9), { type: 'replay' });
  assert.deepEqual(keyCommand({ key: '3', target: OUTSIDE }, 9), { type: 'goto', index: 2 });
  assert.deepEqual(keyCommand({ key: 'ArrowRight', target: { nodeType: 3 } }, 9), { type: 'next' });   // no hasAttribute
});

test('Space on a focused button is left to the button, so it is pressed once', () => {
  assert.equal(keyCommand({ key: ' ', target: BUTTON }, 9), null);
  assert.deepEqual(keyCommand({ key: 'ArrowRight', target: BUTTON }, 9), { type: 'next' });
});

test('a held key repeats Next and Back but not play or replay', () => {
  assert.deepEqual(key('ArrowRight', { repeat: true }), { type: 'next' });
  assert.equal(key('r', { repeat: true }), null);
});

test('held Space toggles once: its repeats are still taken, so the page does not scroll, but do nothing', () => {
  assert.deepEqual(key(' '), { type: 'toggle' });
  assert.deepEqual(key(' ', { repeat: true }), { type: 'hold' });
  assert.equal(keyCommand({ key: ' ', repeat: true, target: BUTTON }, 9), null);
});

test('animate only a learner move forward by exactly one step, or a replay, never with reduced motion', () => {
  assert.equal(shouldAnimate(2, 3, { learner: true }), true);
  assert.equal(shouldAnimate(2, 4, { learner: true }), false);
  assert.equal(shouldAnimate(3, 2, { learner: true }), false);
  assert.equal(shouldAnimate(2, 3, { learner: false }), false);
  assert.equal(shouldAnimate(2, 2, { replay: true }), true);
  assert.equal(shouldAnimate(2, 3, { learner: true, reduced: true }), false);
  assert.equal(shouldAnimate(2, 2, { replay: true, reduced: true }), false);
});

// ---- createStage under a minimal fake DOM: enough for the stage, its panels and controls ----

class FakeNode {
  remove() {
    if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }
}
class FakeText extends FakeNode {
  constructor(text) { super(); this.text = text; }
}
class FakeElement extends FakeNode {
  constructor(tagName) { super(); this.tagName = tagName.toUpperCase(); this.children = []; this.attrs = new Map(); }
  get firstChild() { return this.children[0] || null; }
  append(...nodes) {
    for (const n of nodes) {
      const node = n instanceof FakeNode ? n : new FakeText(String(n));
      node.remove();
      node.parent = this;
      this.children.push(node);
    }
  }
  // As in the DOM: a node moved here leaves its old parent; a null reference appends.
  insertBefore(node, ref) {
    node.remove();
    node.parent = this;
    const at = ref ? this.children.indexOf(ref) : -1;
    if (at < 0) this.children.push(node);
    else this.children.splice(at, 0, node);
    return node;
  }
  // As in the DOM: true for the element itself and its descendants, false for null.
  contains(node) {
    for (let n = node; n; n = n.parent) if (n === this) return true;
    return false;
  }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  removeAttribute(k) { this.attrs.delete(k); }
  hasAttribute(k) { return this.attrs.has(k); }
  toggleAttribute(k, on) { if (on) this.attrs.set(k, ''); else this.attrs.delete(k); }
  addEventListener(type, f) { (this.listeners ||= {})[type] = f; }
  querySelectorAll() { return []; }
}

// Every element under node (itself included) for which pred is true, in document order.
function findAll(node, pred, out = []) {
  if (node instanceof FakeElement) {
    if (pred(node)) out.push(node);
    for (const child of node.children) findAll(child, pred, out);
  }
  return out;
}
function textOf(node) {
  return node instanceof FakeText ? node.text : node.children.map(textOf).join('');
}

// Installs the fake globals, runs fn with the set of document keydown listeners, restores.
function withFakeDocument(fn) {
  const keydown = new Set();
  const saved = { document: globalThis.document, Node: globalThis.Node };
  globalThis.Node = FakeNode;
  globalThis.document = {
    createElement: (t) => new FakeElement(t),
    createElementNS: (ns, t) => new FakeElement(t),
    addEventListener: (type, f) => { if (type === 'keydown') keydown.add(f); },
    removeEventListener: (type, f) => { if (type === 'keydown') keydown.delete(f); },
    activeElement: null,   // nothing focused: the ledger and inspector move no focus
  };
  try {
    return fn(keydown);
  } finally {
    globalThis.document = saved.document;
    globalThis.Node = saved.Node;
  }
}

function tinyRun(renderer) {
  const step = (n, events) => ({ id: 's' + n, name: 'Step ' + n, role: 'technique', caption: 'c', events, labels: {}, values: {}, changed: null, code: {} });
  return compileRun({
    renderers: [renderer], origin: 'hand-written', metrics: ['model_calls'], variants: [],
    steps: [
      step(1, [{ seq: 1, type: 'run.start', system_tokens: 1, tools_tokens: 0, capacity: 10, origin: 'hand-written' }, { seq: 2, type: 'user.message', text: 'hi', tokens: 1 }]),
      step(2, [{ seq: 3, type: 'model.request', tokens_in: 2, cached_tokens: 0, messages: [], tools: [] }]),
    ],
  });
}

const STORE = { setLast() {}, pref: (k, fallback) => fallback, setPref() {} };

test('createStage adds one keydown listener and destroy removes it', () => {
  RENDERERS.fine = () => ({ apply() {}, destroy() {} });
  try {
    withFakeDocument((keydown) => {
      const host = new FakeElement('div');
      const stage = createStage(host, { run: tinyRun('fine'), store: STORE, slug: 'x' });
      assert.equal(stage.step(), 1);
      assert.equal(keydown.size, 1);
      stage.destroy();
      assert.equal(keydown.size, 0);
      assert.equal(host.children.length, 0);
    });
  } finally {
    delete RENDERERS.fine;
  }
});

test('createStage that throws leaves no keydown listener and no DOM behind', () => {
  RENDERERS.boom = () => ({ apply() { throw new Error('apply failed'); }, destroy() {} });
  try {
    withFakeDocument((keydown) => {
      const host = new FakeElement('div');
      assert.throws(() => createStage(host, { run: tinyRun('boom'), store: STORE, slug: 'x' }), /apply failed/);
      assert.equal(keydown.size, 0);
      assert.equal(host.children.length, 0);
    });
  } finally {
    delete RENDERERS.boom;
  }
});

// A fake location that records every hash write, installed for fn only.
function withFakeLocation(fn) {
  const had = Object.hasOwn(globalThis, 'location');
  const saved = globalThis.location;
  const writes = [];
  globalThis.location = {
    hash: '#home',
    replace(h) { writes.push(h); this.hash = h; },
    set href(v) { writes.push(v); },
  };
  try {
    return fn(writes);
  } finally {
    if (had) globalThis.location = saved;
    else delete globalThis.location;
  }
}

function recordingStore() {
  const last = [];
  return { last, setLast: (slug, n) => last.push([slug, n]), pref: (k, fallback) => fallback, setPref() {} };
}

test('by default each step is saved with setLast and written to the hash', () => {
  RENDERERS.fine = () => ({ apply() {}, destroy() {} });
  try {
    withFakeDocument(() => withFakeLocation((writes) => {
      const store = recordingStore();
      const stage = createStage(new FakeElement('div'), { run: tinyRun('fine'), store, slug: 'x' });
      stage.goto(2);
      assert.deepEqual(store.last, [['x', 1], ['x', 2]]);
      assert.deepEqual(writes, ['#x-s1', '#x-s2']);
      stage.destroy();
    }));
  } finally {
    delete RENDERERS.fine;
  }
});

test('with route: false stepping saves nothing and leaves the location alone', () => {
  RENDERERS.fine = () => ({ apply() {}, destroy() {} });
  try {
    withFakeDocument((keydown) => withFakeLocation((writes) => {
      const store = recordingStore();
      const steps = [];
      const stage = createStage(new FakeElement('div'), {
        run: tinyRun('fine'), store, slug: 'x', initialStep: 1, controls: false, route: false, onStep: (n) => steps.push(n),
      });
      stage.goto(2, { animate: true });
      assert.equal(stage.step(), 2);
      assert.deepEqual(steps, [1, 2]);
      assert.deepEqual(store.last, []);
      assert.deepEqual(writes, []);
      assert.equal(globalThis.location.hash, '#home');
      assert.equal(keydown.size, 0);    // controls: false takes no document keys
      stage.destroy();
    }));
  } finally {
    delete RENDERERS.fine;
  }
});

// ---- Strip Board plan Task 1: a renderer the runtime lacks, and the origin note ----

function runWith(renderers, origin = 'hand-written') {
  const run = tinyRun('fine');
  return { ...run, renderers, origin };
}

function errorsIn(host) {
  return findAll(host, (n) => n.hasAttribute('data-stage-error'));
}

test('a renderer the runtime lacks shows a visible message; the ones it has still mount', () => {
  const mounted = [];
  RENDERERS.fine = (el) => { mounted.push(el); return { apply() {}, destroy() {} }; };
  try {
    withFakeDocument(() => {
      const host = new FakeElement('div');
      const stage = createStage(host, { run: runWith(['fine', 'graph']), store: STORE, slug: 'x', route: false });
      assert.equal(mounted.length, 1);
      assert.equal(mounted[0].getAttribute('data-view-of'), 'fine');
      const errors = errorsIn(host);
      assert.equal(errors.length, 1);
      assert.equal(textOf(errors[0]), "This stage needs the renderer 'graph', which this version of the course does not have.");
      stage.destroy();
    });
  } finally {
    delete RENDERERS.fine;
  }
});

test('the board view mounts beside the message for graph', () => {
  const registry = { board: () => ({ apply() {}, destroy() {} }) };
  withFakeDocument(() => {
    const host = new FakeElement('div');
    const stage = createStage(host, { run: runWith(['board', 'graph']), store: STORE, slug: 'x', route: false, registry });
    const views = findAll(host, (n) => n.getAttribute('data-view-of') !== null);
    assert.deepEqual(views.map((n) => n.getAttribute('data-view-of')), ['board']);
    assert.equal(errorsIn(host).length, 1);
    assert.match(textOf(errorsIn(host)[0]), /'graph'/);
    stage.destroy();
  });
});

// A renderer that records what the stage gives it, for tests of the stage alone.
function stubRenderer() {
  const calls = [];
  let destroyed = 0;
  const make = (el, run) => {
    calls.push({ type: 'create', el, run });
    return { apply(prev, snap, opts) { calls.push({ type: 'apply', prev, snap, opts }); }, destroy() { destroyed++; } };
  };
  return { make, calls, destroyed: () => destroyed };
}

test('createStage mounts what the registry gives it', () => {
  const stub = stubRenderer();
  withFakeDocument(() => {
    const host = new FakeElement('div');
    const run = runWith(['board']);
    const stage = createStage(host, { run, store: STORE, slug: 'x', route: false, registry: { board: stub.make } });
    const [create, first] = stub.calls;
    assert.equal(create.type, 'create');
    assert.equal(create.run, run);
    assert.equal(create.el.getAttribute('data-view-of'), 'board');
    assert.equal(first.type, 'apply');
    assert.equal(first.prev, null);
    assert.equal(first.snap, run.steps[0]);
    assert.equal(first.opts.animate, false);
    stage.destroy();
    assert.equal(stub.destroyed(), 1);
  });
});

test('a registry given to createStage replaces the runtime one: a name only RENDERERS has is a message', () => {
  const stub = stubRenderer();
  withFakeDocument(() => {
    const host = new FakeElement('div');
    const stage = createStage(host, { run: runWith(['board']), store: STORE, slug: 'x', route: false, registry: { other: stub.make } });
    assert.equal(stub.calls.length, 0);
    assert.match(textOf(errorsIn(host)[0]), /'board'/);
    stage.destroy();
  });
});

test('the run getter gives the Run on screen, and follows setRun', () => {
  const stub = stubRenderer();
  withFakeDocument(() => {
    const host = new FakeElement('div');
    const a = runWith(['board']);
    const b = runWith(['board']);
    const stage = createStage(host, { run: a, store: STORE, slug: 'x', route: false, registry: { board: stub.make } });
    assert.equal(stage.run, a);
    stage.goto(2);
    stage.setRun(b);
    assert.equal(stage.run, b);
    assert.equal(stub.calls.filter((c) => c.type === 'apply').at(-1).snap, b.steps[1]);
    stage.destroy();
  });
});

test('a stage with no renderer it can draw still shows the message, and its controls still step', () => {
  withFakeDocument(() => {
    const host = new FakeElement('div');
    const stage = createStage(host, { run: runWith(['graph']), store: STORE, slug: 'x', route: false });
    assert.equal(errorsIn(host).length, 1);
    assert.match(textOf(errorsIn(host)[0]), /'graph'/);
    const [next] = findAll(host, (n) => n.getAttribute('data-ctl') === 'next');
    next.listeners.click();
    assert.equal(stage.step(), 2);
    assert.equal(host.children[0].getAttribute('data-step'), '2');
    stage.destroy();
  });
});

test('setRun replaces the message: no message is left once every renderer is known', () => {
  RENDERERS.fine = () => ({ apply() {}, destroy() {} });
  try {
    withFakeDocument(() => {
      const host = new FakeElement('div');
      const stage = createStage(host, { run: runWith(['graph', 'code']), store: STORE, slug: 'x', route: false });
      assert.deepEqual(errorsIn(host).map(textOf).map((t) => t.match(/'(\w+)'/)[1]), ['graph', 'code']);
      stage.setRun(runWith(['fine']));
      assert.equal(errorsIn(host).length, 0);
      stage.destroy();
    });
  } finally {
    delete RENDERERS.fine;
  }
});

function originNote(host) {
  const [note] = findAll(host, (n) => n.getAttribute('class') === 'stage-origin');
  return note.hidden ? null : textOf(note);
}

test('the origin note follows the run: hand-written and authored have one, recorded and live none', () => {
  RENDERERS.fine = () => ({ apply() {}, destroy() {} });
  try {
    withFakeDocument(() => {
      const host = new FakeElement('div');
      const stage = createStage(host, { run: runWith(['fine'], 'authored'), store: STORE, slug: 'x', route: false });
      assert.equal(originNote(host), ORIGIN_NOTES.authored);
      stage.setRun(runWith(['fine'], 'recorded'));
      assert.equal(originNote(host), null);
      stage.setRun(runWith(['fine'], 'hand-written'));
      assert.equal(originNote(host), ORIGIN_NOTES['hand-written']);
      stage.setRun(runWith(['fine'], 'live'));
      assert.equal(originNote(host), null);
      stage.destroy();
    });
  } finally {
    delete RENDERERS.fine;
  }
});

test('the origin notes say what the shared contract says', () => {
  assert.deepEqual(Object.keys(ORIGIN_NOTES).sort(), ['authored', 'hand-written']);
  assert.equal(ORIGIN_NOTES['hand-written'], "Example run. The model's replies were written by hand. The harness steps are real "
    + 'output from the companion code. Token counts are estimates at four characters per token.');
  assert.equal(ORIGIN_NOTES.authored, 'Example run, written by hand for this lesson. Some or all of its steps did not come '
    + 'from the companion code, and their numbers are examples.');
});

// ---- Strip Board plan Task 5: stage keys act only when the stage is on screen or focused ----

test('keysLive', () => {
  assert.equal(KEYS_MIN_VISIBLE, 0.3);
  assert.equal(keysLive({ focusInside: false, ratio: 0.29 }), false);
  assert.equal(keysLive({ focusInside: false, ratio: 0.3 }), true);
  assert.equal(keysLive({ focusInside: true, ratio: 0 }), true);
});

// A fake IntersectionObserver the test drives: see(ratio) reports the observed element at
// that ratio, as the browser's callback would.
function withFakeObserver(fn) {
  const had = Object.hasOwn(globalThis, 'IntersectionObserver');
  const saved = globalThis.IntersectionObserver;
  const made = [];
  globalThis.IntersectionObserver = class {
    constructor(callback, options) {
      this.callback = callback;
      this.options = options;
      this.targets = [];
      this.disconnected = false;
      made.push(this);
    }
    observe(el) { this.targets.push(el); }
    unobserve(el) { this.targets = this.targets.filter((t) => t !== el); }
    disconnect() { this.disconnected = true; this.targets = []; }
    see(ratio) {
      this.callback(this.targets.map((target) => ({ target, intersectionRatio: ratio, isIntersecting: ratio > 0 })), this);
    }
  };
  try {
    return fn(made);
  } finally {
    if (had) globalThis.IntersectionObserver = saved;
    else delete globalThis.IntersectionObserver;
  }
}

function threeSteps() {
  const run = tinyRun('fine');
  return { ...run, steps: [...run.steps, { ...run.steps[1], id: 's3', name: 'Step 3' }] };
}

// A keydown sent to every document listener; returns whether it was preventDefault-ed.
function press(keydown, k, target) {
  let prevented = false;
  const e = { key: k, target, defaultPrevented: false, preventDefault() { prevented = true; this.defaultPrevented = true; } };
  for (const f of keydown) f(e);
  return prevented;
}

function keyStage(fn) {
  RENDERERS.fine = () => ({ apply() {}, destroy() {} });
  try {
    withFakeDocument((keydown) => withFakeObserver((made) => {
      const host = new FakeElement('div');
      const stage = createStage(host, { run: threeSteps(), store: STORE, slug: 'x', route: false });
      try {
        fn({ stage, root: host.children[0], keydown, made });
      } finally {
        stage.destroy();
      }
    }));
  } finally {
    delete RENDERERS.fine;
  }
}

test('one observer per stage, on its view, with thresholds 0, 0.3 and 1', () => {
  keyStage(({ root, made }) => {
    assert.equal(made.length, 1);
    assert.deepEqual(made[0].options.threshold, [0, 0.3, 1]);
    assert.equal(made[0].targets.length, 1);
    assert.equal(made[0].targets[0].getAttribute('class'), 'stage-views');
    assert.equal(made[0].targets[0].parent, root);
  });
});

test('off screen with focus on the page, Space is left to the page and does not play', () => {
  keyStage(({ stage, keydown, made }) => {
    made[0].see(0.1);
    assert.equal(press(keydown, ' ', BODY), false);
    assert.equal(stage.player.state().playing, false);
    assert.equal(press(keydown, 'ArrowRight', BODY), false);
    assert.equal(press(keydown, '3', BODY), false);
    assert.equal(stage.step(), 1);
  });
});

test('on screen, ArrowRight steps and Space plays, both taken from the page', () => {
  keyStage(({ stage, keydown, made }) => {
    made[0].see(0.5);
    assert.equal(press(keydown, 'ArrowRight', BODY), true);
    assert.equal(stage.step(), 2);
    assert.equal(press(keydown, ' ', BODY), true);
    assert.equal(stage.player.state().playing, true);
  });
});

test('off screen with focus inside the stage, ArrowRight still steps', () => {
  keyStage(({ stage, root, keydown, made }) => {
    made[0].see(0);
    const [next] = findAll(root, (n) => n.getAttribute('data-ctl') === 'next');
    assert.equal(press(keydown, 'ArrowRight', next), true);
    assert.equal(stage.step(), 2);
  });
});

test('data-keys follows the visible ratio', () => {
  keyStage(({ root, made }) => {
    assert.equal(root.getAttribute('data-keys'), 'off');
    made[0].see(0.3);
    assert.equal(root.getAttribute('data-keys'), 'on');
    made[0].see(0.29);
    assert.equal(root.getAttribute('data-keys'), 'off');
    made[0].see(1);
    assert.equal(root.getAttribute('data-keys'), 'on');
    made[0].see(0);
    assert.equal(root.getAttribute('data-keys'), 'off');
  });
});

test('destroy disconnects the observer', () => {
  let observer = null;
  keyStage(({ made }) => { observer = made[0]; });
  assert.equal(observer.disconnected, true);
});

test('without IntersectionObserver, keys act only with focus inside the stage', () => {
  RENDERERS.fine = () => ({ apply() {}, destroy() {} });
  const had = Object.hasOwn(globalThis, 'IntersectionObserver');
  const saved = globalThis.IntersectionObserver;
  delete globalThis.IntersectionObserver;
  try {
    withFakeDocument((keydown) => {
      const host = new FakeElement('div');
      const stage = createStage(host, { run: threeSteps(), store: STORE, slug: 'x', route: false });
      const root = host.children[0];
      assert.equal(root.getAttribute('data-keys'), 'off');
      assert.equal(press(keydown, 'ArrowRight', BODY), false);
      assert.equal(stage.step(), 1);
      const [back] = findAll(root, (n) => n.getAttribute('data-ctl') === 'back');
      assert.equal(press(keydown, 'ArrowRight', back), true);
      assert.equal(stage.step(), 2);
      stage.destroy();
    });
  } finally {
    if (had) globalThis.IntersectionObserver = saved;
    delete RENDERERS.fine;
  }
});

test('the key help line names keys in words, with no arrow or dash glyphs', () => {
  keyStage(({ root }) => {
    const [help] = findAll(root, (n) => n.getAttribute('class') === 'keys');
    const text = textOf(help);
    assert.equal(text, 'While the stage is on screen: Left and Right step, Space plays or pauses, R replays, 1 to 9 jump.');
    for (const glyph of ['←', '→', '–']) assert.equal(text.includes(glyph), false, glyph);
    const kbds = findAll(help, (n) => n.tagName === 'KBD').map(textOf);
    assert.deepEqual(kbds, ['Left', 'Right', 'Space', 'R', '1', '9']);
  });
});

// ---- Review of Task 5: Space is left to any focused link or control ----

function fakeTarget(tagName, attrs = {}) {
  return {
    tagName,
    hasAttribute: (n) => Object.hasOwn(attrs, n),
    getAttribute: (n) => (Object.hasOwn(attrs, n) ? attrs[n] : null),
  };
}

test('Space on a focused link is left to the link', () => {
  assert.equal(keyCommand({ key: ' ', target: fakeTarget('A', { href: '#home' }) }, 9), null);
  assert.equal(keyCommand({ key: ' ', repeat: true, target: fakeTarget('A', { href: '#home' }) }, 9), null);
  assert.deepEqual(keyCommand({ key: 'ArrowRight', target: fakeTarget('A', { href: '#home' }) }, 9), { type: 'next' });
});

test('an anchor with no href is not a link: Space still toggles', () => {
  assert.deepEqual(keyCommand({ key: ' ', target: fakeTarget('A') }, 9), { type: 'toggle' });
});

test('Space on a focused element with an interactive role is left to it', () => {
  for (const role of ['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'option']) {
    assert.equal(keyCommand({ key: ' ', target: fakeTarget('DIV', { role }) }, 9), null, role);
  }
  assert.deepEqual(keyCommand({ key: ' ', target: fakeTarget('DIV', { role: 'note' }) }, 9), { type: 'toggle' });
  assert.equal(keyCommand({ key: ' ', target: fakeTarget('SUMMARY') }, 9), null);
});

test('an IntersectionObserver that throws leaves no keydown listener and no DOM behind', () => {
  RENDERERS.fine = () => ({ apply() {}, destroy() {} });
  const had = Object.hasOwn(globalThis, 'IntersectionObserver');
  const saved = globalThis.IntersectionObserver;
  globalThis.IntersectionObserver = class { constructor() { throw new Error('observer failed'); } };
  try {
    withFakeDocument((keydown) => {
      const host = new FakeElement('div');
      let stage = null;
      try {
        stage = createStage(host, { run: threeSteps(), store: STORE, slug: 'x', route: false });
      } catch {
        // Either outcome is fine, provided nothing is left behind when it throws.
      }
      if (stage) {
        assert.equal(keydown.size, 1);
        stage.destroy();
      }
      assert.equal(keydown.size, 0);
      assert.equal(host.children.length, 0);
    });
  } finally {
    if (had) globalThis.IntersectionObserver = saved;
    else delete globalThis.IntersectionObserver;
    delete RENDERERS.fine;
  }
});

// ---- Strip Board plan Task 9: the step chips, the scrubber, speed, the caption and Compare runs ----

test('stepChips', () => assert.deepEqual(stepChips(4, 2, 0), [
  { n: 1, state: 'past', left: true }, { n: 2, state: 'past', left: false }, { n: 3, state: 'now', left: false }, { n: 4, state: 'future', left: false }]));

test('stepChips marks no chip left on first show, and never the current one', () => {
  assert.deepEqual(stepChips(2, 0, null).map(c => c.left), [false, false]);
  assert.deepEqual(stepChips(2, 1, 1).map(c => c.left), [false, false]);
});

const LESSON = JSON.parse(readFileSync(new URL('../../dist/data/lessons/02-2.json', import.meta.url), 'utf8'));
const MAIN_02_2 = compileRun(LESSON.stage), MISS_02_2 = compileRun(LESSON.stage, 'missing-file');

function stubbed(run) {
  return { ...run, renderers: ['fine'] };
}

// A stage on a stub renderer that records every apply; fn gets the stage, its root and the calls.
function stubStage(options, fn) {
  const calls = [];
  RENDERERS.fine = () => ({ apply(prev, snap, opts) { calls.push({ snap, opts }); }, destroy() {} });
  try {
    withFakeDocument(() => withFakeLocation(() => {
      const host = new FakeElement('div');
      const stage = createStage(host, { store: STORE, slug: 'x', route: false, ...options });
      try {
        fn({ stage, root: host.children[0], calls });
      } finally {
        stage.destroy();
      }
    }));
  } finally {
    delete RENDERERS.fine;
  }
}

const byAttr = (root, name, value) => findAll(root, (n) => (value === undefined ? n.hasAttribute(name) : n.getAttribute(name) === String(value)));
const fire = (el, type, extra = {}) => {
  let prevented = false;
  el.listeners[type]({ target: el, preventDefault() { prevented = true; }, ...extra });
  return prevented;
};

test('one chip per step, a link to its route with its number and name; a click moves there and keeps the page', () => {
  stubStage({ run: stubbed(MAIN_02_2) }, ({ stage, root, calls }) => {
    const chips = byAttr(root, 'data-step-chip');
    assert.equal(chips.length, 9);
    assert.deepEqual(chips.map(c => c.tagName), Array(9).fill('A'));
    assert.equal(chips[5].getAttribute('href'), '#x-s6');
    assert.equal(textOf(chips[5]), '6' + MAIN_02_2.steps[5].name);
    assert.equal(chips[0].getAttribute('aria-current'), 'step');
    assert.equal(fire(chips[5], 'click'), true);
    assert.equal(stage.step(), 6);
    assert.equal(root.getAttribute('data-step'), '6');
    assert.equal(chips[5].getAttribute('aria-current'), 'step');
    assert.equal(chips[0].getAttribute('aria-current'), null);
    assert.equal(chips[0].hasAttribute('data-left'), true);
    assert.equal(calls.at(-1).opts.animate, false);   // a jump of five steps does not animate
    fire(chips[6], 'click');
    assert.equal(calls.at(-1).opts.animate, true);    // one step forward does
    assert.equal(chips[5].hasAttribute('data-left'), true);
    assert.equal(chips[0].hasAttribute('data-left'), false);
  });
});

test('the scrubber is a range over the steps; its input event moves to its value and its valuetext follows', () => {
  stubStage({ run: stubbed(MAIN_02_2) }, ({ stage, root }) => {
    const [scrub] = byAttr(root, 'data-ctl', 'scrub');
    assert.equal(scrub.tagName, 'INPUT');
    assert.deepEqual(['type', 'min', 'max', 'step'].map(a => scrub.getAttribute(a)), ['range', '1', '9', '1']);
    assert.equal(scrub.getAttribute('aria-valuetext'), `Step 1 of 9: ${MAIN_02_2.steps[0].name}`);
    scrub.value = '4';
    fire(scrub, 'input');
    assert.equal(stage.step(), 4);
    assert.equal(scrub.getAttribute('aria-valuetext'), `Step 4 of 9: ${MAIN_02_2.steps[3].name}`);
    stage.goto(7);
    assert.equal(scrub.value, '7');
    const segs = findAll(root, (n) => n.getAttribute('class') === 'seg');
    assert.equal(segs.length, 9);
    assert.equal(segs[0].parent.getAttribute('aria-hidden'), 'true');
    assert.deepEqual(segs.map(s => s.getAttribute('data-state')), ['past', 'past', 'past', 'past', 'past', 'past', 'now', 'future', 'future']);
  });
});

test('speed is a radio group over the player speeds; choosing one sets the player and the pref', () => {
  const prefs = [];
  const store = { setLast() {}, pref: (k, fallback) => fallback, setPref: (k, v) => prefs.push([k, v]) };
  stubStage({ run: stubbed(MAIN_02_2), store }, ({ stage, root }) => {
    const radios = findAll(root, (n) => n.tagName === 'INPUT' && n.getAttribute('type') === 'radio');
    assert.deepEqual(radios.map(r => textOf(r.parent)), ['0.5×', '1×', '1.5×', '2×']);
    assert.equal(new Set(radios.map(r => r.getAttribute('name'))).size, 1);
    assert.deepEqual(radios.map(r => Boolean(r.checked)), [false, true, false, false]);
    fire(radios[3], 'change');
    assert.equal(stage.player.state().speed, 2);
    assert.deepEqual(prefs, [['speed', 2]]);
    assert.deepEqual(radios.map(r => Boolean(r.checked)), [false, false, false, true]);
  });
});

test('the caption is a polite live region: "4 / 9", the name, the role and the text', () => {
  stubStage({ run: stubbed(MAIN_02_2), initialStep: 4 }, ({ root }) => {
    const [cap] = byAttr(root, 'data-caption');
    assert.equal(cap.getAttribute('aria-live'), 'polite');
    const snap = MAIN_02_2.steps[3];
    const part = (cls) => textOf(findAll(cap, (n) => n.getAttribute('class') === cls)[0]);
    assert.equal(part('cap-n'), '4 / 9');
    assert.equal(part('cap-name'), snap.name);
    assert.equal(part('cap-text'), snap.caption);
    const [shape] = findAll(cap, (n) => n.getAttribute('class') === 'rs');
    assert.equal(shape.getAttribute('data-role'), snap.role);
    assert.equal(shape.getAttribute('aria-hidden'), 'true');
    assert.ok(['Problem', 'Technique', 'Solution', 'Trade-off', 'Insight'].includes(part('role-tag')));
  });
});

test('the stage has no metrics strip and no what-changed list', () => {
  stubStage({ run: stubbed(MAIN_02_2), initialStep: 4 }, ({ root }) => {
    assert.equal(byAttr(root, 'data-metric').length, 0);
    assert.equal(findAll(root, (n) => /\b(stage-metrics|stage-changed|changed)\b/.test(n.getAttribute('class') || '')).length, 0);
  });
});

test('the controls: Back, Play, Next and Replay as drawn icons with names', () => {
  stubStage({ run: stubbed(MAIN_02_2) }, ({ root }) => {
    const names = ['back', 'play', 'next', 'replay'].map(c => byAttr(root, 'data-ctl', c)[0]);
    assert.deepEqual(names.map(b => b.getAttribute('aria-label')), ['Back', 'Play', 'Next', 'Replay step']);
    for (const b of names) assert.equal(findAll(b, (n) => n.tagName === 'SVG').length, 1);
  });
});

const COMPARE = { a: { label: 'As written', run: stubbed(MAIN_02_2) }, b: { label: 'The file is missing', run: stubbed(MISS_02_2) } };

test('without compare there is no Compare runs toggle', () => {
  stubStage({ run: stubbed(MAIN_02_2) }, ({ root }) => {
    assert.equal(byAttr(root, 'data-compare-toggle').length, 0);
  });
});

test('Compare runs: the toggle shows two flat racks at the step and the difference; the board still gets the state', () => {
  stubStage({ run: COMPARE.a.run, compare: COMPARE, initialStep: 4 }, ({ stage, root, calls }) => {
    const [toggle] = byAttr(root, 'data-compare-toggle');
    const [panel] = byAttr(root, 'data-compare');
    assert.equal(toggle.getAttribute('aria-pressed'), 'false');
    assert.equal(panel.hasAttribute('hidden'), true);
    fire(toggle, 'click');
    assert.equal(toggle.getAttribute('aria-pressed'), 'true');
    assert.equal(panel.hasAttribute('hidden'), false);
    const [view] = byAttr(root, 'data-view-of', 'fine');
    assert.equal(view.hasAttribute('hidden'), true);
    const racks = findAll(panel, (n) => n.getAttribute('class') === 'flat-rack');
    assert.equal(racks.length, 2);
    const ids = racks.map(r => byAttr(r, 'data-rack-strip').map(e => e.getAttribute('data-rack-strip')));
    assert.deepEqual(ids, [MAIN_02_2.steps[3].window.blocks.map(b => b.id), MISS_02_2.steps[3].window.blocks.map(b => b.id)]);
    assert.equal(textOf(byAttr(panel, 'data-compare-diff')[0]),
      'At step 4, the file is missing holds the same number of strips and 30 fewer tokens est.');

    stage.player.next();
    assert.equal(calls.at(-1).snap, COMPARE.a.run.steps[4]);
    assert.equal(calls.at(-1).opts.animate, false);   // hidden: the board is set, never animated
    assert.match(textOf(byAttr(panel, 'data-compare-diff')[0]), /^At step 5, /);

    fire(toggle, 'click');
    assert.equal(toggle.getAttribute('aria-pressed'), 'false');
    assert.equal(panel.hasAttribute('hidden'), true);
    assert.equal(view.hasAttribute('hidden'), false);
  });
});

test('Compare runs clamps the step to each run\'s length', () => {
  const short = { ...COMPARE.b.run, steps: COMPARE.b.run.steps.slice(0, 3) };
  const compare = { a: COMPARE.a, b: { label: 'Short', run: short } };
  stubStage({ run: COMPARE.a.run, compare, initialStep: 9 }, ({ root }) => {
    fire(byAttr(root, 'data-compare-toggle')[0], 'click');
    const racks = findAll(root, (n) => n.getAttribute('class') === 'flat-rack');
    assert.deepEqual(byAttr(racks[1], 'data-rack-strip').map(e => e.getAttribute('data-rack-strip')),
      short.steps[2].window.blocks.map(b => b.id));
  });
});

test('the run plate says which run the board shows', () => {
  stubStage({ run: COMPARE.a.run, compare: COMPARE }, ({ stage, root }) => {
    const [plate] = byAttr(root, 'data-run-plate');
    assert.match(textOf(plate), /As written$/);
    stage.setRun(COMPARE.b.run);
    assert.match(textOf(plate), /The file is missing$/);
    stage.setRun(COMPARE.a.run);
    assert.match(textOf(plate), /As written$/);
  });
});

// ---- Review of Task 9: Compare across a run switch, and chip clicks that open a new tab ----

test('Compare stays on across setRun: the new host is hidden and the racks follow the new step', () => {
  stubStage({ run: COMPARE.a.run, compare: COMPARE, initialStep: 4 }, ({ stage, root }) => {
    fire(byAttr(root, 'data-compare-toggle')[0], 'click');
    const [oldHost] = byAttr(root, 'data-view-of', 'fine');
    stage.setRun(COMPARE.b.run);
    stage.goto(1);
    const hosts = byAttr(root, 'data-view-of', 'fine');
    assert.equal(hosts.length, 1);
    assert.notEqual(hosts[0], oldHost);
    assert.equal(hosts[0].hasAttribute('hidden'), true);
    const [panel] = byAttr(root, 'data-compare');
    assert.equal(panel.hasAttribute('hidden'), false);
    assert.equal(byAttr(root, 'data-compare-toggle')[0].getAttribute('aria-pressed'), 'true');
    const racks = findAll(panel, (n) => n.getAttribute('class') === 'flat-rack');
    assert.deepEqual(racks.map(r => byAttr(r, 'data-rack-strip').map(e => e.getAttribute('data-rack-strip'))),
      [MAIN_02_2.steps[0].window.blocks.map(b => b.id), MISS_02_2.steps[0].window.blocks.map(b => b.id)]);
    assert.match(textOf(byAttr(panel, 'data-compare-diff')[0]), /^At step 1, /);
    assert.match(textOf(byAttr(root, 'data-run-plate')[0]), /The file is missing$/);
  });
});

test('a chip click with a modifier or another button is left to the browser', () => {
  stubStage({ run: stubbed(MAIN_02_2) }, ({ stage, root }) => {
    const chip = byAttr(root, 'data-step-chip', 5)[0];
    for (const extra of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      assert.equal(fire(chip, 'click', { button: 0, ...extra }), false, JSON.stringify(extra));
      assert.equal(stage.step(), 1, JSON.stringify(extra));
    }
    assert.equal(fire(chip, 'click', { button: 0 }), true);
    assert.equal(stage.step(), 5);
  });
});

// ---- Task 10: the ledger, in the stage or in a host the page gives (ledgerEl) ----

function ledgerStage(fn, opts = {}) {
  RENDERERS.fine = () => ({ apply() {}, destroy() {} });
  try {
    withFakeDocument((keydown) => withFakeObserver((made) => {
      const host = new FakeElement('div');
      const stage = createStage(host, { run: threeSteps(), store: STORE, slug: 'x', route: false, ...opts });
      try {
        fn({ stage, host, root: host.children[0], keydown, made });
      } finally {
        stage.destroy();
      }
    }));
  } finally {
    delete RENDERERS.fine;
  }
}
const isLedger = n => n.hasAttribute('data-ledger');

test('without ledgerEl the ledger is inside the stage, after the caption', () => {
  ledgerStage(({ root }) => {
    const [ledger] = findAll(root, isLedger);
    assert.ok(ledger);
    assert.deepEqual(findAll(ledger, n => n.hasAttribute('data-ledger-row')).map(n => n.getAttribute('data-ledger-row')), ['e2']);
  });
});

test('with ledgerEl the ledger goes there, follows the steps, and destroy takes it away', () => {
  const out = new FakeElement('div');
  let stageRef = null;
  ledgerStage(({ stage, root }) => {
    stageRef = stage;
    assert.equal(findAll(root, isLedger).length, 0);
    const [ledger] = findAll(out, isLedger);
    assert.ok(ledger);
    stage.goto(2);
    assert.deepEqual(findAll(out, n => n.hasAttribute('data-ledger-row')).map(n => n.getAttribute('data-ledger-row')), ['e2', 'e3']);
  }, { ledgerEl: out });
  assert.ok(stageRef);
  assert.equal(out.children.length, 0);
});

test('off screen, focus in a ledger outside the stage still counts as inside: ArrowRight steps', () => {
  const out = new FakeElement('div');
  ledgerStage(({ stage, keydown, made }) => {
    made[0].see(0);
    const [btn] = findAll(out, n => n.hasAttribute('data-ledger-open'));
    assert.equal(press(keydown, 'ArrowRight', btn), true);
    assert.equal(stage.step(), 2);
    assert.equal(press(keydown, 'ArrowRight', BODY), false);
    assert.equal(stage.step(), 2);
  }, { ledgerEl: out });
});

test('the stage has no separate inspector: a ledger row turns over in place', () => {
  ledgerStage(({ root }) => {
    assert.equal(findAll(root, n => n.hasAttribute('data-inspector')).length, 0);
  });
});

test('Space on a focused tab panel, such as a back view\'s Neutral format, is left to it, so it scrolls', () => {
  assert.equal(keyCommand({ key: ' ', target: fakeTarget('DIV', { role: 'tabpanel' }) }, 9), null);
  assert.equal(keyCommand({ key: ' ', target: fakeTarget('DIV', { role: 'tabpanel' }), repeat: true }, 9), null);
  assert.deepEqual(keyCommand({ key: 'ArrowRight', target: fakeTarget('DIV', { role: 'tabpanel' }) }, 9), { type: 'next' });
});

// ---- Task 12: the lesson page places the origin note (originEl) and carries the key line itself (keyHelp) ----

const isOrigin = (n) => n.getAttribute('class') === 'stage-origin';

test('with originEl the origin note goes there, follows the run, and destroy takes it away', () => {
  const out = new FakeElement('div');
  ledgerStage(({ stage, root }) => {
    assert.equal(findAll(root, isOrigin).length, 0);
    const [note] = findAll(out, isOrigin);
    assert.equal(note.hidden ? null : textOf(note), ORIGIN_NOTES['hand-written']);
    stage.setRun({ ...threeSteps(), origin: 'recorded' });
    assert.equal(note.hidden, true);
  }, { originEl: out });
  assert.equal(out.children.length, 0);
});

test('keyHelp: false leaves the key line out; by default the stage has it', () => {
  const keyLines = (root) => findAll(root, (n) => n.getAttribute('class') === 'keys').length;
  ledgerStage(({ root }) => assert.equal(keyLines(root), 1));
  ledgerStage(({ root }) => assert.equal(keyLines(root), 0), { keyHelp: false });
});

test('every step chip keeps its step name in the DOM (only CSS hides it), so the chip is named', () => {
  ledgerStage(({ root }) => {
    const names = findAll(root, (n) => n.hasAttribute('data-step-chip'))
      .map((c) => findAll(c, (n) => n.getAttribute('class') === 'chip-t').map(textOf));
    assert.deepEqual(names, threeSteps().steps.map((s) => [s.name]));
  });
});
