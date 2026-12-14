import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../core/store.js';
import { readFileSync } from 'node:fs';
import { compileRun } from '../core/run.js';
import { createChecks } from './check-ui.js';

// ---- a small fake DOM: enough for the check forms and a stage with no controls ----

class FakeNode {
  remove() {
    if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }
  get textContent() { return ''; }
}
class FakeText extends FakeNode {
  constructor(text) { super(); this.text = text; }
  get textContent() { return this.text; }
}
class FakeElement extends FakeNode {
  constructor(tagName) {
    super();
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.attrs = new Map();
    this.listeners = new Map();
  }
  get firstChild() { return this.children[0] || null; }
  // As in the DOM: a child that is not a node, null included, is written as its string.
  append(...nodes) {
    for (const n of nodes) {
      const node = n instanceof FakeNode ? n : new FakeText(String(n));
      node.remove();
      node.parent = this;
      this.children.push(node);
    }
  }
  insertBefore(node, ref) {
    node.remove();
    node.parent = this;
    const at = ref ? this.children.indexOf(ref) : -1;
    if (at < 0) this.children.push(node);
    else this.children.splice(at, 0, node);
    return node;
  }
  contains(node) {
    for (let n = node; n; n = n.parent) if (n === this) return true;
    return false;
  }
  get textContent() { return this.children.map((c) => c.textContent).join(''); }
  set textContent(text) {
    for (const c of [...this.children]) c.remove();
    if (text !== '') this.append(String(text));
  }
  get hidden() { return this.attrs.has('hidden'); }
  set hidden(on) { if (on) this.attrs.set('hidden', ''); else this.attrs.delete('hidden'); }
  get value() { return this.attrs.get('value') ?? ''; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  removeAttribute(k) { this.attrs.delete(k); }
  hasAttribute(k) { return this.attrs.has(k); }
  toggleAttribute(k, on) { if (on) this.attrs.set(k, ''); else this.attrs.delete(k); }
  focus() { if (globalThis.document) globalThis.document.activeElement = this; }
  addEventListener(type, f) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(f);
  }
  dispatch(type) {
    const e = { type, target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    for (const f of this.listeners.get(type) || []) f(e);
    return e;
  }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

function walk(node, out = []) {
  if (node instanceof FakeElement) {
    out.push(node);
    for (const c of node.children) walk(c, out);
  }
  return out;
}
function all(root, pred) { return walk(root).filter(pred); }
function one(root, pred) { return all(root, pred)[0] || null; }
const byAttr = (name, value) => (el) => el.attrs.has(name) && (value === undefined || el.attrs.get(name) === value);

// Installs the fake document and location for fn; returns {keydown, hashWrites}.
function withFakePage(fn) {
  const keydown = new Set();
  const hashWrites = [];
  const saved = { document: globalThis.document, Node: globalThis.Node };
  const hadLocation = Object.hasOwn(globalThis, 'location');
  const savedLocation = globalThis.location;
  globalThis.Node = FakeNode;
  globalThis.document = {
    createElement: (t) => new FakeElement(t),
    createElementNS: (ns, t) => new FakeElement(t),
    createTextNode: (t) => new FakeText(t),
    addEventListener: (type, f) => { if (type === 'keydown') keydown.add(f); },
    removeEventListener: (type, f) => { if (type === 'keydown') keydown.delete(f); },
    activeElement: null,
  };
  globalThis.location = { hash: '#lesson-s2', replace(h) { hashWrites.push(h); this.hash = h; } };
  try {
    return fn({ keydown, hashWrites });
  } finally {
    globalThis.document = saved.document;
    globalThis.Node = saved.Node;
    if (hadLocation) globalThis.location = savedLocation;
    else delete globalThis.location;
  }
}

// A real store over in-memory storage, with every write recorded.
function recordingStore(initial) {
  let text = initial ? JSON.stringify({ v: 1, passed: {}, checks: {}, last: null, prefs: {}, ...initial }) : null;
  const store = createStore({ getItem: () => text, setItem: (k, v) => { text = v; } });
  const calls = [];
  for (const name of ['markCheck', 'markPassed', 'setLast']) {
    const real = store[name];
    store[name] = (...args) => { calls.push([name, ...args]); return real(...args); };
  }
  return { store, calls };
}

const WHO = {
  id: 'who', kind: 'choose', prompt: 'Who runs the tool?', multiple: false,
  options: [{ text: 'The model', correct: false, why: 'It only asks.' }, { text: 'The harness', correct: true, why: 'It runs tools.' }, { text: 'The user', correct: false, why: 'Not here.' }],
};
const BOTH = {
  id: 'both', kind: 'choose', prompt: 'Which go in the window?', multiple: true,
  options: [{ text: 'Tool result', correct: true, why: 'Appended.' }, { text: 'Disk', correct: false, why: 'No.' }, { text: 'Your message', correct: true, why: 'Appended too.' }],
};

// A compiled stage of three steps for the predict item, drawn by a renderer that draws nothing.
function stageDef() {
  const step = (n, events) => ({ id: 's' + n, name: 'Step ' + n, role: 'technique', caption: 'c' + n, events, labels: {}, values: {}, changed: null, code: {} });
  return {
    renderers: ['blank'], origin: 'hand-written', metrics: ['model_calls'], variants: [],
    steps: [
      step(1, [{ seq: 1, type: 'run.start', system_tokens: 1, tools_tokens: 0, capacity: 10, origin: 'hand-written' }, { seq: 2, type: 'user.message', text: 'hi', tokens: 1 }]),
      step(2, [{ seq: 3, type: 'model.request', tokens_in: 2, cached_tokens: 0, messages: [], tools: [] }]),
      step(3, [{ seq: 4, type: 'model.response', stop: 'end', text: 'ok', tool_calls: [], tokens_out: 1 }]),
    ],
  };
}
const PREDICT = {
  id: 'next', kind: 'predict', before: 's3', prompt: 'What comes next?', multiple: false,
  options: [{ text: 'A reply', correct: true, why: 'The model answers.' }, { text: 'Nothing', correct: false, why: 'Something does.' }],
};

function form(host, id) { return one(host, byAttr('data-check', id)); }
function answer(host, id, indexes) {
  const f = form(host, id);
  for (const input of all(f, (el) => el.tagName === 'INPUT')) input.checked = indexes.includes(Number(input.value));
  return f.dispatch('submit');
}
function feedbackText(host, id) { return one(form(host, id), byAttr('data-feedback')).textContent; }
function doneShown(host) { return !one(host, byAttr('data-lesson-done')).hidden; }
// The words shown under option i: its verdict and its reason, or '' when it shows none.
function verdict(host, id, i) {
  const li = one(form(host, id), byAttr('data-option', String(i)));
  const v = one(li, (el) => el.attrs.get('class') === 'ck-verdict');
  return v.hidden ? '' : all(v, (el) => el.tagName === 'SPAN').map((el) => el.textContent).join(' ');
}
function button(host, id, text) { return one(form(host, id), (el) => el.tagName === 'BUTTON' && el.textContent === text); }

// ---- tests ----

test('a wrong answer records nothing, sets data-result="wrong" and says why for chosen and missed options', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    const { store, calls } = recordingStore();
    let passed = 0;
    createChecks(host, { items: [WHO], store, lessonId: 'L', onPassed: () => passed++ });
    const e = answer(host, 'who', [0]);
    assert.equal(e.defaultPrevented, true);
    assert.equal(form(host, 'who').getAttribute('data-result'), 'wrong');
    assert.deepEqual(calls, []);
    assert.deepEqual(store.checksDone('L'), []);
    assert.equal(passed, 0);
    assert.match(feedbackText(host, 'who'), /Not quite/);
    assert.equal(verdict(host, 'who', 0), 'Not right It only asks.');
    assert.equal(verdict(host, 'who', 1), 'Also right It runs tools.');
    assert.equal(verdict(host, 'who', 2), '');                           // neither chosen nor right
    assert.equal(form(host, 'who').hasAttribute('data-done'), false);   // the answer stays open
  });
});

test('feedback never shows the text "null" (Element.append writes a null child as text)', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    createChecks(host, { items: [WHO, BOTH], store: recordingStore().store, lessonId: 'L' });
    answer(host, 'who', [0]);
    assert.doesNotMatch(feedbackText(host, 'who'), /null/);
    answer(host, 'both', [0, 2]);
    assert.doesNotMatch(feedbackText(host, 'both'), /null/);
  });
});

test('a right answer calls markCheck and closes the item', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    const { store, calls } = recordingStore();
    createChecks(host, { items: [WHO, BOTH], store, lessonId: 'L' });
    answer(host, 'who', [1]);
    const f = form(host, 'who');
    assert.equal(f.getAttribute('data-result'), 'right');
    assert.equal(f.hasAttribute('data-done'), true);
    assert.deepEqual(calls, [['markCheck', 'L', 'who']]);
    assert.match(feedbackText(host, 'who'), /^Right\./);
    assert.equal(doneShown(host), false);   // one of two
  });
});

test('the first full pass calls markPassed with an ISO time, then onPassed, once, and shows Lesson done', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    const { store, calls } = recordingStore();
    const order = [];
    createChecks(host, { items: [WHO, BOTH], store, lessonId: 'L', onPassed: () => order.push(['onPassed', store.isPassed('L')]) });
    answer(host, 'both', [0, 1]);           // wrong first: nothing
    button(host, 'both', 'Try again').dispatch('click');
    answer(host, 'both', [0, 2]);
    answer(host, 'who', [1]);
    answer(host, 'who', [1]);               // a done item cannot be answered again
    const passes = calls.filter((c) => c[0] === 'markPassed');
    assert.equal(passes.length, 1);
    assert.equal(passes[0][1], 'L');
    assert.equal(new Date(passes[0][2]).toISOString(), passes[0][2]);
    assert.deepEqual(order, [['onPassed', true]]);   // after markPassed
    assert.equal(doneShown(host), true);
    assert.match(one(host, byAttr('data-check-tally')).textContent, /2 of 2/);
  });
});

test('after a reload, items already done render as done and the lesson as done, with no new store calls', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    const { store, calls } = recordingStore({ passed: { L: '2026-12-14T10:00:00.000Z' }, checks: { L: { who: true, both: true } } });
    let passed = 0;
    createChecks(host, { items: [WHO, BOTH], store, lessonId: 'L', onPassed: () => passed++ });
    for (const id of ['who', 'both']) {
      const f = form(host, id);
      assert.equal(f.getAttribute('data-result'), 'right', id);
      assert.equal(f.hasAttribute('data-done'), true, id);
      assert.match(feedbackText(host, id), /Answered right earlier/);
    }
    const checked = all(form(host, 'both'), (el) => el.tagName === 'INPUT' && el.checked).map((el) => el.value);
    assert.deepEqual(checked, ['0', '2']);
    assert.equal(doneShown(host), true);
    assert.deepEqual(calls, []);
    assert.equal(passed, 0);
  });
});

test('a lesson whose items are all done but is not passed passes on mount, once', () => {
  withFakePage(() => {
    // The learner answered who and both; an item they never answered was then removed.
    const { store, calls } = recordingStore({ checks: { L: { who: true, both: true } } });
    let passed = 0;
    const host = new FakeElement('div');
    createChecks(host, { items: [WHO, BOTH], store, lessonId: 'L', onPassed: () => passed++ });
    const passes = calls.filter((c) => c[0] === 'markPassed');
    assert.equal(passes.length, 1);
    assert.equal(new Date(passes[0][2]).toISOString(), passes[0][2]);
    assert.equal(passed, 1);
    assert.equal(store.isPassed('L'), true);
    assert.equal(doneShown(host), true);
    // A second page load finds it passed and does nothing more.
    createChecks(new FakeElement('div'), { items: [WHO, BOTH], store, lessonId: 'L', onPassed: () => passed++ });
    assert.equal(calls.filter((c) => c[0] === 'markPassed').length, 1);
    assert.equal(passed, 1);
  });
});

test('a lesson with no items never passes on mount', () => {
  withFakePage(() => {
    const { store, calls } = recordingStore({ checks: { L: { old: true } } });
    let passed = 0;
    createChecks(new FakeElement('div'), { items: [], store, lessonId: 'L', onPassed: () => passed++ });
    assert.deepEqual(calls, []);
    assert.equal(passed, 0);
  });
});

const racks = (host) => all(host, byAttr('data-rack-strip')).reduce((out, el) => {
  const list = all(host, (n) => n.attrs.get('class') === 'flat-rack');
  const at = list.findIndex((r) => r.contains(el));
  (out[at] ||= []).push(el.attrs.get('data-rack-strip'));
  return out;
}, []);

test('the predict item shows the window frozen before the asked step, then the step itself', () => {
  const lesson = JSON.parse(readFileSync(new URL('../../dist/data/lessons/02-2.json', import.meta.url), 'utf8'));
  const MAIN = compileRun(lesson.stage);
  const item = lesson.checks.find((c) => c.kind === 'predict');
  withFakePage(({ keydown, hashWrites }) => {
    const host = new FakeElement('div');
    const { store, calls } = recordingStore();
    const checks = createChecks(host, { items: [item], stage: lesson.stage, store, lessonId: '02.2' });
    assert.deepEqual(racks(host), [MAIN.steps[2].window.blocks.map((b) => b.id)]);
    assert.match(host.textContent, new RegExp(`The run, stopped after step 3: ${MAIN.steps[2].name}`));
    assert.equal(all(host, byAttr('data-stage')).length, 0);   // no second stage any more
    const right = item.options.findIndex((o) => o.correct);
    answer(host, item.id, [right === 0 ? 1 : 0]);
    assert.equal(racks(host).length, 1);                       // a wrong answer reveals nothing
    button(host, item.id, 'Try again').dispatch('click');
    answer(host, item.id, [right]);
    assert.deepEqual(racks(host), [MAIN.steps[2].window.blocks.map((b) => b.id), MAIN.steps[3].window.blocks.map((b) => b.id)]);
    assert.equal(calls.some((c) => c[0] === 'setLast'), false);
    assert.deepEqual(hashWrites, []);
    assert.equal(keydown.size, 0);
    checks.destroy();
    assert.equal(host.children.length, 0);
  });
});

test('a predict item already done shows both racks', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    const { store } = recordingStore({ checks: { L: { next: true } }, passed: { L: '2026-12-14T10:00:00.000Z' } });
    createChecks(host, { items: [PREDICT], stage: stageDef(), store, lessonId: 'L' });
    const run = compileRun(stageDef());
    assert.deepEqual(racks(host), [run.steps[1].window.blocks.map((b) => b.id), run.steps[2].window.blocks.map((b) => b.id)]);
  });
});

function reopenedShown(host) { return !one(host, byAttr('data-lesson-reopened')).hidden; }

test('a lesson passed before a check was added is reopened, then done again with no new markPassed', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    const { store, calls } = recordingStore({ passed: { L: '2026-12-14T10:00:00.000Z' }, checks: { L: { who: true } } });
    let passed = 0;
    createChecks(host, { items: [WHO, BOTH], store, lessonId: 'L', onPassed: () => passed++ });
    assert.equal(doneShown(host), false);
    assert.equal(reopenedShown(host), true);
    assert.equal(one(host, byAttr('data-lesson-reopened')).textContent,
      'You passed this lesson before a check was added. Answer the new one to finish it again.');
    assert.equal(one(host, byAttr('data-check-tally')).textContent, '1 of 2 checks answered right');
    assert.equal(passed, 0);
    answer(host, 'both', [0, 2]);
    assert.equal(doneShown(host), true);
    assert.equal(reopenedShown(host), false);
    assert.equal(calls.some((c) => c[0] === 'markPassed'), false);
    assert.equal(store.isPassed('L'), true);   // the passed record is kept throughout
    assert.equal(passed, 1);                   // the page learns the lesson is done again
  });
});

test('a lesson never passed shows neither Lesson done nor the reopened note until it passes', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    const { store } = recordingStore({ checks: { L: { who: true } } });
    createChecks(host, { items: [WHO, BOTH], store, lessonId: 'L' });
    assert.equal(doneShown(host), false);
    assert.equal(reopenedShown(host), false);
    answer(host, 'both', [0, 2]);
    assert.equal(doneShown(host), true);
    assert.equal(reopenedShown(host), false);
  });
});

test('each item is a fieldset whose legend is a Q band and the prompt, with Check my answer and a status region', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    createChecks(host, { items: [WHO, BOTH], store: recordingStore().store, lessonId: 'L' });
    const legends = all(host, (el) => el.tagName === 'LEGEND');
    assert.deepEqual(legends.map((el) => el.textContent), ['Q1 Who runs the tool?', 'Q2 Which go in the window?']);
    for (const id of ['who', 'both']) {
      assert.ok(button(host, id, 'Check my answer'), id);
      assert.equal(one(form(host, id), byAttr('data-feedback')).getAttribute('role'), 'status');
    }
  });
});

test('a missed right option reads Also right with its reason; a chosen right one reads Right', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    createChecks(host, { items: [BOTH], store: recordingStore().store, lessonId: 'L' });
    answer(host, 'both', [0]);
    assert.equal(verdict(host, 'both', 0), 'Right Appended.');
    assert.equal(verdict(host, 'both', 1), '');
    assert.equal(verdict(host, 'both', 2), 'Also right Appended too.');
    assert.doesNotMatch(host.textContent, /Missed/);
  });
});

test('after a wrong answer Try again shows, and pressing it clears the choice, every mark and data-result', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    const { store, calls } = recordingStore();
    createChecks(host, { items: [WHO], store, lessonId: 'L' });
    assert.equal(button(host, 'who', 'Try again').hidden, true);
    answer(host, 'who', [0]);
    const again = button(host, 'who', 'Try again');
    assert.equal(again.hidden, false);
    assert.equal(button(host, 'who', 'Check my answer').hidden, true);
    const inputs = all(form(host, 'who'), (el) => el.tagName === 'INPUT');
    assert.ok(inputs.every((el) => el.disabled), 'the graded answer is locked until Try again');
    again.dispatch('click');
    assert.ok(inputs.every((el) => !el.checked && !el.disabled));
    assert.deepEqual([0, 1, 2].map((i) => verdict(host, 'who', i)), ['', '', '']);
    assert.equal(all(form(host, 'who'), byAttr('data-fb')).length, 0);
    assert.equal(form(host, 'who').hasAttribute('data-result'), false);
    assert.equal(feedbackText(host, 'who'), '');
    assert.equal(again.hidden, true);
    assert.equal(button(host, 'who', 'Check my answer').hidden, false);
    answer(host, 'who', [1]);                                // and it can be answered again
    assert.equal(form(host, 'who').getAttribute('data-result'), 'right');
    assert.deepEqual(calls.filter((c) => c[0] === 'markCheck'), [['markCheck', 'L', 'who']]);
  });
});

test('a graded wrong answer cannot be submitted again until Try again', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    const { store, calls } = recordingStore();
    createChecks(host, { items: [WHO], store, lessonId: 'L' });
    answer(host, 'who', [0]);
    answer(host, 'who', [1]);                                // the locked form ignores it
    assert.equal(form(host, 'who').getAttribute('data-result'), 'wrong');
    assert.equal(verdict(host, 'who', 0), 'Not right It only asks.');
    assert.deepEqual(calls, []);
  });
});

test('a right answer hides Try again', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    createChecks(host, { items: [WHO], store: recordingStore().store, lessonId: 'L' });
    answer(host, 'who', [1]);
    assert.equal(form(host, 'who').getAttribute('data-result'), 'right');
    assert.equal(button(host, 'who', 'Try again').hidden, true);
    assert.equal(verdict(host, 'who', 1), 'Right It runs tools.');
  });
});

test('an item answered right earlier shows Right under its right options and no Try again', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    createChecks(host, { items: [BOTH], store: recordingStore({ checks: { L: { both: true } } }).store, lessonId: 'L' });
    assert.equal(verdict(host, 'both', 0), 'Right Appended.');
    assert.equal(verdict(host, 'both', 2), 'Right Appended too.');
    assert.equal(button(host, 'both', 'Try again').hidden, true);
  });
});

test('a wrong answer sent from a focused option moves focus to Try again, and Try again to the first option', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    createChecks(host, { items: [WHO], store: recordingStore().store, lessonId: 'L' });
    const inputs = all(form(host, 'who'), (el) => el.tagName === 'INPUT');
    inputs[0].focus();                                       // Enter on a focused radio submits the form
    answer(host, 'who', [0]);
    assert.equal(document.activeElement, button(host, 'who', 'Try again'));
    button(host, 'who', 'Try again').dispatch('click');
    assert.equal(document.activeElement, inputs[0]);
  });
});

test('a wrong answer moves focus to Try again even when nothing in the form had focus', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    createChecks(host, { items: [WHO], store: recordingStore().store, lessonId: 'L' });
    document.activeElement = null;                           // Safari does not focus a clicked button
    answer(host, 'who', [0]);
    assert.equal(document.activeElement, button(host, 'who', 'Try again'));
  });
});

const live = (el) => el.attrs.get('role') === 'status' || el.attrs.has('aria-live');

test('each answer is announced once: the item result is the only live region, and it says when the lesson is done', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    createChecks(host, { items: [WHO, BOTH], store: recordingStore().store, lessonId: 'L' });
    const regions = all(host, live);
    assert.deepEqual(regions.map((el) => el.attrs.has('data-feedback')), [true, true]);
    answer(host, 'who', [1]);
    assert.doesNotMatch(feedbackText(host, 'who'), /Lesson done/);
    answer(host, 'both', [0, 2]);
    assert.match(feedbackText(host, 'both'), /Lesson done/);
    assert.equal(doneShown(host), true);
  });
});

test('a right answer sent from a focused option keeps focus in the item, on its legend', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    createChecks(host, { items: [WHO, BOTH], store: recordingStore().store, lessonId: 'L' });
    const f = form(host, 'who');
    all(f, (el) => el.tagName === 'INPUT')[1].focus();      // Enter on a focused radio submits the form
    answer(host, 'who', [1]);
    const legend = one(f, (el) => el.tagName === 'LEGEND');
    assert.equal(document.activeElement, legend);            // the inputs are disabled now
    assert.ok(f.contains(document.activeElement));
    assert.equal(legend.getAttribute('tabindex'), '-1');      // focusable, but not a tab stop
    assert.equal(all(f, (el) => el.attrs.get('role') === 'status').length, 1);
  });
});

test('an item answered right earlier takes no focus on mount', () => {
  withFakePage(() => {
    const host = new FakeElement('div');
    createChecks(host, { items: [WHO], store: recordingStore({ checks: { L: { who: true } } }).store, lessonId: 'L' });
    assert.equal(document.activeElement, null);
  });
});
