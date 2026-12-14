import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRun } from '../core/run.js';
import { compareText, createCompare } from './compare.js';

const BUNDLE = new URL('../../dist/data/lessons/02-2.json', import.meta.url);
const STAGE_02_2 = JSON.parse(readFileSync(BUNDLE, 'utf8')).stage;
const MAIN = compileRun(STAGE_02_2), MISS = compileRun(STAGE_02_2, 'missing-file');

test('compareText at step 4', () => assert.equal(compareText(MAIN.steps[3], MISS.steps[3], 4, 'The file is missing'),
  'At step 4, the file is missing holds the same number of strips and 30 fewer tokens est.'));

// A window of the given blocks, each of the given tokens.
function snapOf(blocks) {
  return { window: { total: blocks.reduce((n, b) => n + b.tokens, 0), blocks } };
}
const SYS = { id: 'system', kind: 'system', label: 'System prompt', tokens: 40 };
const USR = { id: 'e2', kind: 'user', label: 'Your message', tokens: 1 };

test('compareText counts one strip and one token in the singular', () => {
  assert.equal(compareText(snapOf([SYS]), snapOf([SYS, USR]), 2, 'One more'),
    'At step 2, one more holds 1 more strip and 1 more token est.');
  assert.equal(compareText(snapOf([SYS, USR]), snapOf([SYS]), 2, 'One less'),
    'At step 2, one less holds 1 fewer strip and 1 fewer token est.');
});

test('compareText in the plural, with thousands grouped', () => {
  const big = { ...USR, id: 'e4', tokens: 1200 };
  assert.equal(compareText(snapOf([SYS]), snapOf([SYS, USR, big]), 7, 'Longer'),
    'At step 7, longer holds 2 more strips and 1,201 more tokens est.');
});

test('compareText for two equal windows names no token difference', () => {
  assert.equal(compareText(snapOf([SYS]), snapOf([SYS]), 1, 'Same'),
    'At step 1, same holds the same number of strips and the same token estimate.');
});

test('compareText with more strips and the same tokens', () => {
  const zero = { ...USR, id: 'e3', tokens: 0 };
  assert.equal(compareText(snapOf([SYS]), snapOf([SYS, zero]), 3, 'Longer'),
    'At step 3, longer holds 1 more strip and the same token estimate.');
});

test('compareText never says "the same number of tokens"', () => {
  for (const [a, b] of [[[SYS], [SYS]], [[SYS], [SYS, { ...USR, tokens: 0 }]]]) {
    assert.doesNotMatch(compareText(snapOf(a), snapOf(b), 1, 'X'), /same number of tokens/);
  }
});

test('compareText keeps the label after its first letter, and uses no arrow or approx glyph', () => {
  const text = compareText(MAIN.steps[7], MISS.steps[7], 8, 'The JSON is broken');
  assert.match(text, /^At step 8, the JSON is broken holds /);
  assert.doesNotMatch(text, /[→≈]/);
});

// ---- createCompare under a minimal fake DOM ----

class FakeNode {
  remove() {
    if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }
}
class FakeText extends FakeNode {
  constructor(text) { super(); this.text = text; }
  get textContent() { return this.text; }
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

test('createCompare shows two racks side by side and the difference line', () => withFakeDocument(() => {
  const host = new FakeElement('div');
  const cmp = createCompare(host);
  cmp.update({ label: 'As written', snap: MAIN.steps[3] }, { label: 'The file is missing', snap: MISS.steps[3] }, 4);
  const racks = host.all(e => e.getAttribute('class') === 'flat-rack');
  assert.deepEqual(racks.map(r => r.getAttribute('aria-label')), ['As written', 'The file is missing']);
  const codes = racks.map(r => r.all(e => e.hasAttribute('data-rack-strip')).map(e => e.children[0].textContent).join(' '));
  assert.deepEqual(codes, ['SYS SYS USR CALL RSLT', 'SYS SYS USR CALL ERR']);
  const [diff] = host.all(e => e.hasAttribute('data-compare-diff'));
  assert.equal(diff.textContent, 'At step 4, the file is missing holds the same number of strips and 30 fewer tokens est.');

  // A later step replaces both racks: no rack is left from step 4.
  cmp.update({ label: 'As written', snap: MAIN.steps[0] }, { label: 'The file is missing', snap: MISS.steps[0] }, 1);
  assert.equal(host.all(e => e.getAttribute('class') === 'flat-rack').length, 2);
  assert.match(host.all(e => e.hasAttribute('data-compare-diff'))[0].textContent, /^At step 1, /);

  cmp.destroy();
  assert.equal(host.children.length, 0);
}));
