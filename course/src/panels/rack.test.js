import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRun } from '../core/run.js';
import { rackItems, createFlatRack } from './rack.js';

const BUNDLE = new URL('../../dist/data/lessons/02-2.json', import.meta.url);
const STAGE_02_2 = JSON.parse(readFileSync(BUNDLE, 'utf8')).stage;
const MAIN = compileRun(STAGE_02_2), MISS = compileRun(STAGE_02_2, 'missing-file');

test('rackItems', () => assert.deepEqual(rackItems(MAIN.steps[3]).map(r => r.code), ['SYS', 'SYS', 'USR', 'CALL', 'RSLT']));

test('rackItems is the window, in order, with each block code', () => {
  for (const run of [MAIN, MISS]) {
    for (const snap of run.steps) {
      assert.deepEqual(rackItems(snap).map(({ code, ...rest }) => rest),
        snap.window.blocks.map(b => ({ id: b.id, kind: b.kind, label: b.label, tokens: b.tokens })));
    }
  }
  assert.deepEqual(rackItems(MISS.steps[3]).map(r => r.code), ['SYS', 'SYS', 'USR', 'CALL', 'ERR']);
});

// ---- createFlatRack under a minimal fake DOM ----

class FakeNode {}
class FakeText extends FakeNode {
  constructor(text) { super(); this.text = text; }
  get textContent() { return this.text; }
}
class FakeElement extends FakeNode {
  constructor(tagName) { super(); this.tagName = tagName.toUpperCase(); this.children = []; this.attrs = new Map(); }
  append(...nodes) { for (const n of nodes) this.children.push(n instanceof FakeNode ? n : new FakeText(String(n))); }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  hasAttribute(k) { return this.attrs.has(k); }
  addEventListener() {}
  get textContent() { return this.children.map(c => c.textContent).join(''); }
  all(pred) {
    const out = [];
    for (const c of this.children) if (c instanceof FakeElement) { if (pred(c)) out.push(c); out.push(...c.all(pred)); }
    return out;
  }
}

function withFakeDocument(fn) {
  const saved = { document: globalThis.document, Node: globalThis.Node };
  globalThis.Node = FakeNode;
  globalThis.document = { createElement: (t) => new FakeElement(t), createElementNS: (ns, t) => new FakeElement(t) };
  try { return fn(); } finally { globalThis.document = saved.document; globalThis.Node = saved.Node; }
}

test('createFlatRack draws a plate and one strip row per block, in window order', () => withFakeDocument(() => {
  const snap = MAIN.steps[3];
  const el = createFlatRack(snap, { title: 'As written', job: 'context window at this step' });
  const rows = el.all(e => e.hasAttribute('data-rack-strip'));
  assert.deepEqual(rows.map(r => [r.getAttribute('data-rack-strip'), r.getAttribute('data-kind')]),
    snap.window.blocks.map(b => [b.id, b.kind]));
  assert.deepEqual(rows.map(r => r.textContent),
    ['SYSSystem prompt', 'SYSTool definitions', 'USRYour message', 'CALLTool call: read_file', 'RSLTTool result']
      .map((t, i) => t + snap.window.blocks[i].tokens));
  const text = el.textContent;
  assert.ok(text.includes('As written'));
  assert.ok(text.includes('context window at this step'));
  assert.ok(text.includes('169 tokens est.'));
  assert.doesNotMatch(text, /[→≈]/);
}));

test('createFlatRack groups thousands and works with an empty window', () => withFakeDocument(() => {
  const snap = { window: { total: 1234, blocks: [{ id: 'e2', kind: 'user', label: 'Your message', tokens: 1234, cached: false, summary: false }] } };
  assert.ok(createFlatRack(snap, { title: 'T', job: 'J' }).textContent.includes('1,234 tokens est.'));
  const empty = createFlatRack({ window: { total: 0, blocks: [] } }, { title: 'T', job: 'J' });
  assert.equal(empty.all(e => e.hasAttribute('data-rack-strip')).length, 0);
  assert.ok(empty.textContent.includes('0 tokens est.'));
}));
