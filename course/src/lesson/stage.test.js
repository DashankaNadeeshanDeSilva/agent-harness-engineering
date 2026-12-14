import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RENDERERS, ORIGIN_NOTES, KEYS_MIN_VISIBLE, stepFromKey, keyCommand, keysLive, shouldAnimate, createStage } from './stage.js';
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
