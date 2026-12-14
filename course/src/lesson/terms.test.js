import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstUse, markTerms } from './terms.js';

test('firstUse', () => {
  assert.deepEqual(firstUse('Each turn, and turns after', 'turn'), {index: 5, length: 4});
  assert.equal(firstUse('a returning value', 'turn'), null);
  assert.deepEqual(firstUse('Tool calls run', 'tool call'), {index: 0, length: 10});
});

test('firstUse takes a plural, ignores case, and reads regex characters in a term as text', () => {
  assert.deepEqual(firstUse('The turns end.', 'turn'), {index: 4, length: 5});
  assert.equal(firstUse('turnstile', 'turn'), null);
  assert.deepEqual(firstUse('a max_turns cap', 'max_turns'), {index: 2, length: 9});
  assert.equal(firstUse('a+b', 'a.b'), null);
  assert.equal(firstUse('', 'turn'), null);
});

// ---- markTerms under a small fake DOM: text nodes, elements, splitText and replaceWith ----

class FakeText {
  constructor(data) { this.nodeType = 3; this.data = data; this.parentNode = null; }
  splitText(at) {
    const rest = new FakeText(this.data.slice(at));
    this.data = this.data.slice(0, at);
    const kids = this.parentNode.childNodes;
    kids.splice(kids.indexOf(this) + 1, 0, rest);
    rest.parentNode = this.parentNode;
    return rest;
  }
  replaceWith(node) {
    const kids = this.parentNode.childNodes;
    kids[kids.indexOf(this)] = node;
    node.parentNode = this.parentNode;
    this.parentNode = null;
  }
  get textContent() { return this.data; }
}

class FakeEl {
  constructor(tagName, attrs = {}, kids = []) {
    this.nodeType = 1; this.tagName = tagName.toUpperCase(); this.attrs = { ...attrs }; this.childNodes = [];
    this.parentNode = null;
    for (const k of kids) this.append(typeof k === 'string' ? new FakeText(k) : k);
  }
  append(...nodes) { for (const n of nodes) { const c = typeof n === 'string' ? new FakeText(n) : n; c.parentNode = this; this.childNodes.push(c); } }
  setAttribute(n, v) { this.attrs[n] = String(v); }
  getAttribute(n) { return Object.hasOwn(this.attrs, n) ? this.attrs[n] : null; }
  addEventListener() {}
  get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
}

function withFakeDocument(fn) {
  const saved = globalThis.document;
  globalThis.document = { createElement: (t) => new FakeEl(t), createTextNode: (d) => new FakeText(d) };
  globalThis.Node = globalThis.Node || FakeText;
  try { return fn(); } finally { globalThis.document = saved; }
}

function buttons(node, out = []) {
  if (node.nodeType === 1) {
    if (node.tagName === 'BUTTON') out.push(node);
    for (const c of node.childNodes) buttons(c, out);
  }
  return out;
}

const TERMS = [{ term: 'turn', definition: 'One pass.' }, { term: 'agent loop', definition: 'The loop.' }, { term: 'tool call', definition: 'A request.' }];

test('markTerms wraps only the first use of each term in a button.term, in document order', () => withFakeDocument(() => {
  const root = new FakeEl('div', {}, [
    new FakeEl('p', {}, ['The agent loop runs a turn, then another turn.']),
    new FakeEl('p', {}, ['Each turn may hold a tool call.']),
  ]);
  const marked = markTerms(root, TERMS);
  const found = buttons(root);
  assert.deepEqual(found.map((b) => [b.textContent, b.getAttribute('data-term'), b.getAttribute('class'), b.getAttribute('type')]), [
    ['agent loop', 'agent loop', 'term', 'button'],
    ['turn', 'turn', 'term', 'button'],
    ['tool call', 'tool call', 'term', 'button'],
  ]);
  assert.equal(root.textContent, 'The agent loop runs a turn, then another turn.Each turn may hold a tool call.');
  assert.deepEqual(marked.sort(), ['agent loop', 'tool call', 'turn']);
}));

test('markTerms skips code, links, headings and buttons, and returns only what it marked', () => withFakeDocument(() => {
  const root = new FakeEl('div', {}, [
    new FakeEl('h2', {}, ['One turn']),
    new FakeEl('p', {}, [new FakeEl('code', {}, ['turn']), ' and ', new FakeEl('a', { href: '#home' }, ['turn']), ' then a turn.']),
  ]);
  const marked = markTerms(root, TERMS);
  const found = buttons(root);
  assert.equal(found.length, 1);
  assert.equal(found[0].parentNode.tagName, 'P');
  assert.deepEqual(marked, ['turn']);
  assert.equal(root.textContent, 'One turnturn and turn then a turn.');
}));

test('markTerms prefers the longest term where two overlap', () => withFakeDocument(() => {
  const root = new FakeEl('p', {}, ['A tool call result.']);
  markTerms(root, [{ term: 'tool', definition: 'x' }, { term: 'tool call', definition: 'y' }]);
  assert.deepEqual(buttons(root).map((b) => b.textContent), ['tool call']);
}));
