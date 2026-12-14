import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRun } from '../core/run.js';
import { ledgerView, ledgerCells, createLedger } from './ledger.js';
import { createBackView } from './inspector.js';
import { indexRun } from '../renderers/board.layout.js';
import { fmtInt } from '../core/format.js';
import { FIELD_NOTES } from './field-notes.js';

const BUNDLE = new URL('../../dist/data/lessons/02-2.json', import.meta.url);
const STAGE = JSON.parse(readFileSync(BUNDLE, 'utf8')).stage;
const RUN_02_2 = compileRun(STAGE);
const VARIANTS = STAGE.variants.map(v => compileRun(STAGE, v.id));
const SCHEMA = JSON.parse(readFileSync(new URL('../../../schema/trace-events.schema.json', import.meta.url), 'utf8'));

const EMITTED = ['run.start', 'user.message', 'model.request', 'model.response', 'tool.call', 'tool.result', 'assistant.deliver', 'run.end'];

test('ledgerView', () => {
  const v = ledgerView(RUN_02_2.steps[3]);
  assert.equal(v.length, 5); assert.deepEqual(v.map(r => r.state), ['past', 'past', 'past', 'now', 'now']);
});

test('ledgerView at step 1 has the one row of that step, marked now', () => {
  assert.deepEqual(ledgerView(RUN_02_2.steps[0]).map(r => [r.eventId, r.state]), [['e2', 'now']]);
});

test('ledgerView keeps every ledger field and leaves the frozen snapshot alone', () => {
  const snap = RUN_02_2.steps[5];
  const v = ledgerView(snap);
  assert.deepEqual(v.map(({ state, ...row }) => row), snap.ledger.map(r => ({ ...r })));
  assert.ok(v.every(r => r.step <= snap.index + 1));
  assert.ok(!Object.isFrozen(v[0]));
});

test('ledgerView at the last step lists every event but run.start and run.end', () => {
  const last = RUN_02_2.steps.at(-1);
  const events = RUN_02_2.steps.flatMap(s => s.events).filter(e => e.type !== 'run.start' && e.type !== 'run.end');
  assert.deepEqual(ledgerView(last).map(r => r.eventId), events.map(e => 'e' + e.seq));
});

test('every emitted field has a note', () => {
  const runs = [RUN_02_2, ...VARIANTS];
  assert.equal(runs.length, 2);
  for (const run of runs) {
    for (const event of run.steps.flatMap(s => s.events)) {
      for (const key of Object.keys(event)) {
        if (key === 'seq' || key === 'type') continue;
        assert.equal(typeof FIELD_NOTES[event.type]?.[key], 'string', `${event.type}.${key} has no note`);
      }
    }
  }
});

test('the notes cover exactly the fields the trace schema gives the eight emitted types', () => {
  assert.deepEqual(Object.keys(FIELD_NOTES).sort(), [...EMITTED].sort());
  for (const type of EMITTED) {
    const def = SCHEMA.oneOf.find(d => d.properties.type.const === type);
    const fields = Object.keys(def.properties).filter(k => k !== 'seq' && k !== 'type');
    assert.deepEqual(Object.keys(FIELD_NOTES[type]).sort(), fields.sort(), type);
  }
});

test('each note is one plain sentence', () => {
  for (const [type, notes] of Object.entries(FIELD_NOTES)) {
    for (const [field, note] of Object.entries(notes)) {
      assert.match(note, /^[A-Z][^]*\.$/, `${type}.${field}`);
      assert.doesNotMatch(note.slice(0, -1), /[.!?](\s|$)/, `${type}.${field} is more than one sentence`);
    }
  }
});

// cached_tokens is not an estimate here: the scripted provider has no cache, so it is always 0.
const NOT_ESTIMATES = new Set(['model.request.cached_tokens']);

test('a note on a token count says it is an estimate at four characters per token', () => {
  for (const [type, notes] of Object.entries(FIELD_NOTES)) {
    for (const [field, note] of Object.entries(notes)) {
      if (!/tokens/.test(field) || NOT_ESTIMATES.has(`${type}.${field}`)) continue;
      assert.match(note, /estimate at four characters per token/, `${type}.${field}`);
    }
  }
});

test('cached_tokens: the note says what a prompt cache count is, and that it is always 0 here', () => {
  const note = FIELD_NOTES['model.request'].cached_tokens;
  assert.match(note, /prompt cache/);
  assert.match(note, /no cache/);
  assert.match(note, /always 0/);
  assert.doesNotMatch(note, /estimate/);
  const requests = [RUN_02_2, ...VARIANTS].flatMap(r => r.steps.flatMap(s => s.events)).filter(e => e.type === 'model.request');
  assert.ok(requests.length > 0);
  assert.ok(requests.every(e => e.cached_tokens === 0), 'the note claims every request here reports 0');
});

test('capacity: the note says the run was given it, set in the fixture for hand-written runs', () => {
  const note = FIELD_NOTES['run.start'].capacity;
  assert.match(note, /context window size this run was given/);
  assert.match(note, /fixture/);
  assert.doesNotMatch(note, /provider/);
  const starts = [RUN_02_2, ...VARIANTS].flatMap(r => r.steps.flatMap(s => s.events)).filter(e => e.type === 'run.start');
  assert.ok(starts.every(e => e.origin === 'hand-written'), 'the note speaks of hand-written runs');
});

test('the notes name no vendor', () => {
  const all = Object.values(FIELD_NOTES).flatMap(n => Object.values(n)).join(' ');
  assert.doesNotMatch(all, /anthropic|openai|claude|gpt|gemini|google|mistral|bedrock|azure|langchain/i);
});

// ---- Task 10: the ledger as a table whose rows turn over to the message ----


const MAIN = RUN_02_2;

test('ledgerCells of the first request', () => assert.deepEqual(
  ledgerCells(MAIN.steps[1].ledger.find(r => r.eventId === 'e3')),
  { n: 2, from: 'Harness', to: 'Model', code: 'WIN', kind: 'window copy', message: MAIN.steps[1].ledger[1].label,
    tokens: fmtInt(MAIN.steps[1].ledger[1].tokens) }));

test('ledgerCells with no token count is an empty cell', () => {
  const row = MAIN.steps[3].ledger.find(r => r.eventId === 'e5');
  assert.equal(row.tokens, null);
  assert.deepEqual(ledgerCells(row),
    { n: 4, from: 'Harness', to: 'Tool', code: 'CALL', kind: 'tool call', message: row.label, tokens: '' });
});

test('ledgerCells names you as You and keeps the kind code and word', () => {
  const row = MAIN.steps[0].ledger[0];
  assert.deepEqual(ledgerCells(row),
    { n: 1, from: 'You', to: 'Harness', code: 'USR', kind: 'user', message: row.label, tokens: fmtInt(row.tokens) });
});

// ---- a minimal fake DOM: elements, text, listeners that bubble, focus ----

class FNode {
  remove() {
    if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }
}
class FText extends FNode {
  constructor(text) { super(); this.text = text; }
}
class FElement extends FNode {
  constructor(tagName) { super(); this.tagName = tagName.toUpperCase(); this.children = []; this.attrs = new Map(); this.listeners = {}; this.style = { setProperty() {} }; }
  get firstChild() { return this.children[0] || null; }
  get nextSibling() {
    if (!this.parent) return null;
    return this.parent.children[this.parent.children.indexOf(this) + 1] || null;
  }
  append(...nodes) {
    for (const n of nodes) {
      const node = n instanceof FNode ? n : new FText(String(n));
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
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  removeAttribute(k) { this.attrs.delete(k); }
  hasAttribute(k) { return this.attrs.has(k); }
  toggleAttribute(k, on) { if (on) this.attrs.set(k, ''); else this.attrs.delete(k); }
  addEventListener(type, f) { (this.listeners[type] ||= []).push(f); }
  focus() { globalThis.document.activeElement = this; }
  get isConnected() { let n = this; while (n.parent) n = n.parent; return n === globalThis.document.body; }
}

function all(node, pred, out = []) {
  if (node instanceof FElement) {
    if (pred(node)) out.push(node);
    for (const child of node.children) all(child, pred, out);
  }
  return out;
}
const attr = (name, value) => n => n.hasAttribute(name) && (value === undefined || n.getAttribute(name) === value);
function textOf(node) {
  return node instanceof FText ? node.text : node.children.map(textOf).join('');
}

// Sends an event to target and then to each ancestor, as a bubbling DOM event would.
function fire(target, type, props = {}) {
  const e = { type, target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...props };
  for (let n = target; n; n = n.parent) for (const f of (n.listeners && n.listeners[type]) || []) f(e);
  return e;
}

function withDom(fn) {
  const saved = { document: globalThis.document, Node: globalThis.Node };
  globalThis.Node = FNode;
  const body = new FElement('body');
  globalThis.document = {
    body,
    activeElement: body,
    createElement: t => new FElement(t),
    createElementNS: (ns, t) => new FElement(t),
  };
  try {
    return fn(body);
  } finally {
    globalThis.document = saved.document;
    globalThis.Node = saved.Node;
  }
}

function ledgerAt(fn) {
  return withDom((body) => {
    const host = new FElement('div');
    body.append(host);
    const ledger = createLedger(host, { run: MAIN });
    try {
      return fn({ ledger, host });
    } finally {
      ledger.destroy();
    }
  });
}

const rowsOf = host => all(host, attr('data-ledger-row'));
const openBtn = (host, id) => all(host, attr('data-ledger-open', id))[0];
const backOf = (host, id) => all(host, attr('data-ledger-back', id))[0];

test('the ledger is a real table: a hidden caption and five column headers', () => ledgerAt(({ ledger, host }) => {
  ledger.update(MAIN.steps[3]);
  const [caption] = all(host, n => n.tagName === 'CAPTION');
  assert.equal(textOf(caption), 'Messages up to this step');
  assert.match(caption.getAttribute('class'), /\bvh\b/);
  const ths = all(host, n => n.tagName === 'TH');
  assert.deepEqual(ths.map(th => th.getAttribute('scope')), ['col', 'col', 'col', 'col', 'col']);
  assert.deepEqual(ths.map(textOf), ['#', 'From, to', 'Kind', 'Message', 'Tokens est.']);
}));

test('at step 4: five rows in order, two of them marked as this step in words', () => ledgerAt(({ ledger, host }) => {
  ledger.update(MAIN.steps[3]);
  const rows = rowsOf(host);
  assert.deepEqual(rows.map(r => r.getAttribute('data-ledger-row')), ['e2', 'e3', 'e4', 'e5', 'e6']);
  const now = rows.filter(r => r.getAttribute('data-state') === 'now');
  assert.deepEqual(now.map(r => r.getAttribute('data-ledger-row')), ['e5', 'e6']);
  for (const r of now) assert.equal(textOf(r.children[0]), r === now[0] ? '4this step' : '5this step');
  for (const r of rows.filter(r => r.getAttribute('data-state') === 'past')) assert.doesNotMatch(textOf(r), /this step/);
}));

test('a row reads its cells: the arrow is drawn, with a hidden "to"', () => ledgerAt(({ ledger, host }) => {
  ledger.update(MAIN.steps[2]);
  const row = rowsOf(host).find(r => r.getAttribute('data-ledger-row') === 'e3');
  const cells = row.children.map(textOf);
  assert.equal(cells[0], '2', 'a past row: the number only');
  assert.equal(cells[1], 'Harness to Model');
  assert.equal(cells[2], 'WIN window copy');
  assert.equal(cells[3], MAIN.steps[1].ledger[1].label);
  assert.equal(cells[4], fmtInt(MAIN.steps[1].ledger[1].tokens));
  assert.equal(all(row.children[1], n => n.tagName === 'SVG').length, 1);
  assert.doesNotMatch(textOf(host), /[→≈]/);
}));

test('the scroller is a focusable region that keeps its own keys', () => ledgerAt(({ host }) => {
  const [scroller] = all(host, attr('data-own-keys'));
  assert.equal(scroller.getAttribute('tabindex'), '0');
  assert.equal(scroller.getAttribute('role'), 'region');
}));

test('opening e3 at step 2 turns the row over to the message', () => ledgerAt(({ ledger, host }) => {
  ledger.update(MAIN.steps[1]);
  const btn = openBtn(host, 'e3');
  assert.equal(btn.tagName, 'BUTTON');
  assert.equal(btn.getAttribute('aria-expanded'), 'false');
  assert.equal(backOf(host, 'e3'), undefined);
  fire(btn, 'click');
  const back = backOf(host, 'e3');
  assert.ok(back);
  assert.equal(btn.getAttribute('aria-expanded'), 'true');
  assert.equal(btn.getAttribute('aria-controls'), back.getAttribute('id'));
  const row = rowsOf(host).find(r => r.getAttribute('data-ledger-row') === 'e3');
  assert.equal(row.nextSibling, back);
  const text = textOf(back);
  assert.match(text, /2 messages and 1 tool definition, sent whole\./);
  assert.match(text, /"tokens_in"/);
  assert.ok(text.includes(FIELD_NOTES['model.request'].tokens_in));
}));

test('an open row stays open across steps, and closes on a step back past it', () => ledgerAt(({ ledger, host }) => {
  ledger.update(MAIN.steps[1]);
  fire(openBtn(host, 'e3'), 'click');
  const back = backOf(host, 'e3');
  ledger.update(MAIN.steps[5]);
  assert.equal(backOf(host, 'e3'), back, 'the same back view, not rebuilt');
  const row = rowsOf(host).find(r => r.getAttribute('data-ledger-row') === 'e3');
  assert.equal(row.nextSibling, back);
  ledger.update(MAIN.steps[0]);
  assert.equal(backOf(host, 'e3'), undefined);
  ledger.update(MAIN.steps[1]);
  assert.equal(backOf(host, 'e3'), undefined, 'a step back past it closed it for good');
  assert.equal(openBtn(host, 'e3').getAttribute('aria-expanded'), 'false');
}));

test('several rows may be open; pressing an open row\'s button closes only it', () => ledgerAt(({ ledger, host }) => {
  ledger.update(MAIN.steps[3]);
  fire(openBtn(host, 'e3'), 'click');
  fire(openBtn(host, 'e5'), 'click');
  assert.ok(backOf(host, 'e3') && backOf(host, 'e5'));
  fire(openBtn(host, 'e3'), 'click');
  assert.equal(backOf(host, 'e3'), undefined);
  assert.ok(backOf(host, 'e5'));
  assert.equal(openBtn(host, 'e3').getAttribute('aria-expanded'), 'false');
}));

test('Escape inside a back view closes it and focuses its button', () => ledgerAt(({ ledger, host }) => {
  ledger.update(MAIN.steps[1]);
  fire(openBtn(host, 'e3'), 'click');
  const [tab] = all(backOf(host, 'e3'), attr('role', 'tab'));
  tab.focus();
  const e = fire(tab, 'keydown', { key: 'Escape' });
  assert.equal(e.defaultPrevented, true);
  assert.equal(backOf(host, 'e3'), undefined);
  assert.equal(document.activeElement, openBtn(host, 'e3'));
}));

test('other keys inside a back view are left alone', () => ledgerAt(({ ledger, host }) => {
  ledger.update(MAIN.steps[1]);
  fire(openBtn(host, 'e3'), 'click');
  const [tab] = all(backOf(host, 'e3'), attr('role', 'tab'));
  assert.equal(fire(tab, 'keydown', { key: 'ArrowRight' }).defaultPrevented, false);
  assert.ok(backOf(host, 'e3'));
}));

test('focus in a row that a step back removes moves to the scroller, not the page', () => ledgerAt(({ ledger, host }) => {
  ledger.update(MAIN.steps[3]);
  fire(openBtn(host, 'e6'), 'click');
  const [tab] = all(backOf(host, 'e6'), attr('role', 'tab'));
  tab.focus();
  ledger.update(MAIN.steps[1]);
  const [scroller] = all(host, attr('data-own-keys'));
  assert.equal(document.activeElement, scroller);
}));

test('setRun closes every open row and draws the new run\'s rows', () => ledgerAt(({ ledger, host }) => {
  ledger.update(MAIN.steps[3]);
  fire(openBtn(host, 'e3'), 'click');
  const miss = VARIANTS[0];
  ledger.setRun(miss);
  ledger.update(miss.steps[3]);
  assert.equal(backOf(host, 'e3'), undefined);
  assert.deepEqual(rowsOf(host).map(r => r.getAttribute('data-ledger-row')), miss.steps[3].ledger.map(r => r.eventId));
  const errRow = rowsOf(host).find(r => r.getAttribute('data-ledger-row') === 'e6');
  assert.match(textOf(errRow), /ERR/);
}));

test('rows follow every step of both runs exactly', () => ledgerAt(({ ledger, host }) => {
  for (const run of [MAIN, ...VARIANTS]) {
    ledger.setRun(run);
    for (const snap of [...run.steps, ...[...run.steps].reverse()]) {
      ledger.update(snap);
      assert.deepEqual(rowsOf(host).map(r => r.getAttribute('data-ledger-row')), snap.ledger.map(r => r.eventId));
    }
  }
}));

test('destroy removes the ledger from its host', () => withDom((body) => {
  const host = new FElement('div');
  body.append(host);
  const ledger = createLedger(host, { run: MAIN });
  ledger.update(MAIN.steps[2]);
  ledger.destroy();
  assert.equal(host.children.length, 0);
}));

// ---- the back view ----

test('createBackView: kind band, the detail fields and text, then the Neutral format tab', () => withDom(() => {
  const ix = indexRun(MAIN);
  const row = MAIN.steps[1].ledger.find(r => r.eventId === 'e3');
  const el = createBackView(ix, row, ix.events.get('e3').event);
  assert.equal(el.getAttribute('data-kind'), 'transport');
  const dts = all(el, n => n.tagName === 'DT').map(textOf);
  assert.deepEqual(dts, ['event', 'kind', 'tokens', 'step']);
  assert.match(textOf(el), /^WIN/);
  const tabs = all(el, attr('role', 'tab'));
  assert.deepEqual(tabs.map(textOf), ['Neutral format']);
  assert.equal(tabs[0].getAttribute('aria-selected'), 'true');
  const [panel] = all(el, attr('role', 'tabpanel'));
  assert.equal(panel.getAttribute('aria-labelledby'), tabs[0].getAttribute('id'));
  const lines = all(panel, n => n.tagName === 'LI');
  assert.equal(textOf(lines[0]), '{');
  const tok = lines.find(li => /"tokens_in"/.test(textOf(li)));
  assert.ok(textOf(tok).includes(FIELD_NOTES['model.request'].tokens_in));
}));

test('createBackView on a tool result uses its kind code', () => withDom(() => {
  const ix = indexRun(MAIN);
  const row = MAIN.steps[3].ledger.find(r => r.eventId === 'e6');
  const el = createBackView(ix, row, ix.events.get('e6').event);
  assert.equal(el.getAttribute('data-kind'), 'tool-result');
  assert.match(textOf(el), /^RSLT/);
}));
