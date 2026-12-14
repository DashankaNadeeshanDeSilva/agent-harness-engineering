import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRun } from '../core/run.js';
import { ACTORS, layoutSequence, rowStates } from './sequence.layout.js';

const BUNDLE = new URL('../../dist/data/lessons/02-2.json', import.meta.url);
const RUN_02_2 = compileRun(JSON.parse(readFileSync(BUNDLE, 'utf8')).stage);

function step(n, events) {
  return { id: 's' + n, name: 'Step ' + n, role: 'technique', caption: '', events, labels: {}, values: {}, changed: null, code: {} };
}

// One model call that answers straight away: no tool lane.
const RUN_NO_TOOLS = compileRun({
  renderers: ['sequence'], origin: 'hand-written', metrics: ['model_calls'], variants: [],
  steps: [
    step(1, [
      { seq: 1, type: 'run.start', system_tokens: 10, tools_tokens: 0, capacity: 1000, origin: 'hand-written' },
      { seq: 2, type: 'user.message', text: 'hi', tokens: 1 },
    ]),
    step(2, [
      { seq: 3, type: 'model.request', tokens_in: 11, cached_tokens: 0, messages: [], tools: [] },
      { seq: 4, type: 'model.response', stop: 'end', text: 'hello', tool_calls: [], tokens_out: 2 },
    ]),
    step(3, [
      { seq: 5, type: 'assistant.deliver', text: 'hello' },
      { seq: 6, type: 'run.end', reason: 'end', turns: 1 },
    ]),
  ],
});

const RUN_EMPTY = compileRun({ renderers: ['sequence'], origin: 'hand-written', metrics: [], variants: [], steps: [] });

test('actors', () => {
  assert.deepEqual(ACTORS, [
    { id: 'user', label: 'You' }, { id: 'harness', label: 'Harness' },
    { id: 'model', label: 'Model' }, { id: 'tool', label: 'Tool' },
  ]);
});

test('layout', () => {
  const L = layoutSequence(RUN_02_2);
  assert.deepEqual(L.lanes.map(l => l.id), ['user', 'harness', 'model', 'tool']);
  assert.equal(L.rows.length, 12);                           // 14 events minus run.start and run.end
  assert.deepEqual(L.rows.slice(0, 3).map(r => r.dir), [1, 1, -1]);
  assert.ok(L.rows.every((r, i) => i === 0 || r.y > L.rows[i - 1].y));
  assert.ok(L.height >= L.rows.at(-1).y);
});

test('lanes with no traffic are left out', () => {
  assert.deepEqual(layoutSequence(RUN_NO_TOOLS).lanes.map(l => l.id), ['user', 'harness', 'model']);
});

test('rowStates', () => {
  const s = rowStates(layoutSequence(RUN_02_2), 4);          // step 4 holds tool.call and tool.result
  assert.deepEqual([...s.values()].filter(v => v === 'now').length, 2);
  assert.equal([...s.values()].filter(v => v === 'past').length, 3);
});

test('lanes spread evenly across the width, in actor order', () => {
  const L = layoutSequence(RUN_02_2, { width: 400 });
  assert.equal(L.width, 400);
  assert.deepEqual(L.lanes.map(l => l.x), [50, 150, 250, 350]);
  assert.deepEqual(L.lanes.map(l => l.label), ['You', 'Harness', 'Model', 'Tool']);
});

test('rows follow the trace: y, ends pulled in by inset, kind, label and step', () => {
  const L = layoutSequence(RUN_02_2, { width: 400, top: 40, rowGap: 30, inset: 5 });
  assert.deepEqual(L.rows.map(r => r.y), L.rows.map((_, i) => 40 + 30 * (i + 1)));
  const [first, , third] = L.rows;
  assert.deepEqual(first, { eventId: 'e2', step: 1, y: 70, x1: 55, x2: 145, dir: 1, kind: 'user', label: 'message' });
  assert.equal(third.x1, 245);                               // model -> harness, right to left
  assert.equal(third.x2, 155);
  assert.equal(third.kind, 'tool-call');
  assert.equal(third.step, 3);
  const deliver = L.rows.at(-1);
  assert.deepEqual([deliver.eventId, deliver.step, deliver.dir, deliver.label], ['e13', 9, -1, 'answer']);
});

test('rowStates covers every row at the first and the last step', () => {
  const L = layoutSequence(RUN_02_2);
  const first = rowStates(L, 1);
  assert.equal(first.size, 12);
  assert.deepEqual([first.get('e2'), first.get('e3')], ['now', 'future']);
  const last = rowStates(L, 9);
  assert.equal([...last.values()].filter(v => v === 'past').length, 11);
  assert.equal(last.get('e13'), 'now');
});

test('a run with no arrows has no lanes and no rows', () => {
  const L = layoutSequence(RUN_EMPTY);
  assert.deepEqual([L.lanes, L.rows], [[], []]);
  assert.ok(L.height > 0);
  assert.equal(rowStates(L, 1).size, 0);
});
