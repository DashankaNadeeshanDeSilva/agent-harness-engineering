import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRun, eventKind, eventActors, defaultLabel, BUILTIN_METRICS } from './run.js';

const BUNDLE = new URL('../../dist/data/lessons/02-2.json', import.meta.url);

let nextSeq = 1;

function ev(type, fields) {
  return { seq: nextSeq++, type, ...fields };
}

// Builds a compiled stage from a list of steps, each a list of events. Resets seq numbering.
function stage(stepEvents, extra = {}) {
  nextSeq = 1;
  const steps = stepEvents.map((events, i) => ({
    id: 's' + (i + 1), name: 'Step ' + (i + 1), role: 'technique', caption: 'Caption ' + (i + 1),
    events, labels: {}, values: {}, changed: null, code: {},
  }));
  return {
    renderers: ['sequence', 'window'], origin: 'hand-written',
    metrics: ['model_calls', 'tool_calls', 'window_tokens'], steps, variants: [], ...extra,
  };
}

function loopEvents() {
  nextSeq = 1;
  return [
    [ev('run.start', { system_tokens: 100, tools_tokens: 50, capacity: 1000, origin: 'hand-written' }), ev('user.message', { text: 'hi', tokens: 2 })],
    [ev('model.request', { tokens_in: 152, cached_tokens: 150, messages: [], tools: [] })],
    [ev('model.response', { stop: 'tool_call', text: '', tool_calls: [{ id: 'c1', name: 'read_file', args: {} }], tokens_out: 8 })],
    [ev('tool.call', { id: 'c1', name: 'read_file', args: {} }), ev('tool.result', { id: 'c1', ok: false, output: 'no such file', tokens: 3 })],
  ];
}

function loopStage(extra) {
  const events = loopEvents();
  const s = stage([], extra);
  s.steps = events.map((evs, i) => ({
    id: 's' + (i + 1), name: 'Step ' + (i + 1), role: 'technique', caption: 'Caption ' + (i + 1),
    events: evs, labels: {}, values: {}, changed: null, code: {},
  }));
  return s;
}

test('window follows the events', () => {
  const run = compileRun(loopStage());
  assert.deepEqual(run.steps[0].window.blocks.map(b => [b.id, b.kind, b.tokens]), [['system', 'system', 100], ['tools', 'system', 50], ['e2', 'user', 2]]);
  assert.deepEqual(run.steps[1].window.blocks.map(b => b.cached), [true, true, false]);
  assert.equal(run.steps[3].window.total, 163);
  assert.deepEqual(run.steps[3].window.blocks.at(-1), { id: 'e6', kind: 'error', label: 'Tool error', tokens: 3, cached: false, summary: false });
  assert.deepEqual(run.steps[3].metrics, { model_calls: 1, tool_calls: 1, window_tokens: 163 });
  assert.deepEqual(run.steps[3].changedMetrics, ['tool_calls', 'window_tokens']);
  assert.deepEqual(run.steps[3].changed, ['+ Tool error (3 tokens)', '~ Tool calls 0 to 1', '~ Tokens in window 160 to 163']);
  assert.equal(run.capacity, 1000);
});

test('step 1 compares against an empty state', () => {
  const run = compileRun(loopStage());
  assert.deepEqual(run.steps[0].changed, [
    '+ System prompt (100 tokens)', '+ Tool definitions (50 tokens)', '+ Your message (2 tokens)',
    '~ Tokens in window 0 to 152',
  ]);
  assert.deepEqual(run.steps[0].changedMetrics, ['window_tokens']);
  assert.equal(run.steps[0].window.capacity, 1000);
});

test('snapshots carry the step fields', () => {
  const s = loopStage();
  s.steps[1].code = { loop: [[3, 7]] };
  const run = compileRun(s);
  assert.deepEqual(run.renderers, ['sequence', 'window']);
  assert.equal(run.origin, 'hand-written');
  assert.deepEqual(run.metricsDef, [
    { id: 'model_calls', label: 'Model calls', format: 'int' },
    { id: 'tool_calls', label: 'Tool calls', format: 'int' },
    { id: 'window_tokens', label: 'Tokens in window', format: 'int' },
  ]);
  const snap = run.steps[1];
  assert.deepEqual([snap.index, snap.id, snap.name, snap.role, snap.caption], [1, 's2', 'Step 2', 'technique', 'Caption 2']);
  assert.deepEqual(snap.code, { loop: [[3, 7]] });
  assert.deepEqual(snap.events.map(e => e.seq), [3]);
});

test('sequence messages follow the event meaning table', () => {
  const run = compileRun(loopStage());
  const msgs = run.steps[2].sequence.messages;
  assert.equal(msgs.length, 3);
  assert.deepEqual(msgs.map(m => m.step), [1, 2, 3]);
  assert.deepEqual(msgs.map(m => m.eventId), ['e2', 'e3', 'e4']);
  assert.deepEqual(msgs.map(m => [m.from, m.to]), [['user', 'harness'], ['harness', 'model'], ['model', 'harness']]);
  assert.deepEqual(msgs.map(m => m.kind), ['user', 'transport', 'tool-call']);
  assert.deepEqual(msgs.map(m => m.label), ['message', 'window · 152 tokens', 'tool call: read_file']);
  assert.deepEqual(run.steps[0].sequence.messages.map(m => m.eventId), ['e2']);
});

test('a step label overrides the default label of that event', () => {
  const s = loopStage();
  s.steps[1].labels = { '3': 'window' };
  const run = compileRun(s);
  assert.equal(run.steps[1].sequence.messages[1].label, 'window');
  assert.equal(run.steps[3].ledger.find(r => r.eventId === 'e3').label, 'window');
});

test('ledger has one row per event except run.start and run.end', () => {
  const s = loopStage();
  s.steps[3].events.push({ seq: 7, type: 'run.end', reason: 'error', turns: 1 });
  const run = compileRun(s);
  const rows = run.steps[3].ledger;
  assert.deepEqual(rows.map(r => r.n), [1, 2, 3, 4, 5]);
  assert.deepEqual(rows.map(r => r.eventId), ['e2', 'e3', 'e4', 'e5', 'e6']);
  assert.deepEqual(rows.map(r => r.step), [1, 2, 3, 4, 4]);
  assert.deepEqual(rows.map(r => r.tokens), [2, 152, 8, null, 3]);
  assert.deepEqual(rows[3], { n: 4, step: 4, eventId: 'e5', from: 'harness', to: 'tool', kind: 'tool-call', label: 'read_file', tokens: null });
  assert.deepEqual(rows[4].kind, 'error');
  assert.deepEqual(rows[4].label, 'error');
});

test('context.compact replaces blocks with a summary where the first one was', () => {
  const s = stage([
    [ev('run.start', { system_tokens: 10, tools_tokens: 0, capacity: 100, origin: 'hand-written' }), ev('user.message', { text: 'a', tokens: 5 })],
    [ev('context.append', { kind: 'tool-result', label: 'Notes', tokens: 7 }), ev('user.message', { text: 'b', tokens: 4 })],
    [ev('context.compact', { replaced: ['e2', 'e4'], summary_tokens: 3 })],
  ]);
  const run = compileRun(s);
  assert.deepEqual(run.steps[0].window.blocks.map(b => b.id), ['system', 'e2']);
  assert.deepEqual(run.steps[2].window.blocks, [
    { id: 'system', kind: 'system', label: 'System prompt', tokens: 10, cached: false, summary: false },
    { id: 'e5', kind: 'system', label: 'Summary', tokens: 3, cached: false, summary: true },
    { id: 'e3', kind: 'tool-result', label: 'Notes', tokens: 7, cached: false, summary: false },
  ]);
  const lines = run.steps[2].changed;
  assert.deepEqual(lines.filter(l => l.startsWith('− ')), ['− Your message', '− Your message']);
  assert.deepEqual(lines.filter(l => l.startsWith('+ ')), ['+ Summary (3 tokens)']);
  assert.deepEqual(lines, ['+ Summary (3 tokens)', '− Your message', '− Your message', '~ Tokens in window 26 to 20']);
});

test('a custom metric takes its value from values and carries forward', () => {
  const s = loopStage({ metrics: ['model_calls', { id: 'cost', label: 'Cost', format: 'usd' }] });
  s.steps[1].values = { cost: 0.012 };
  s.steps[3].values = { cost: 0.05 };
  const run = compileRun(s);
  assert.deepEqual(run.metricsDef, [{ id: 'model_calls', label: 'Model calls', format: 'int' }, { id: 'cost', label: 'Cost', format: 'usd' }]);
  assert.deepEqual(run.steps.map(x => x.metrics.cost), [null, 0.012, 0.012, 0.05]);
  assert.deepEqual(run.steps[1].changedMetrics, ['model_calls', 'cost']);
  assert.deepEqual(run.steps[2].changedMetrics, []);
  assert.deepEqual(run.steps[3].changed.at(-1), '~ Cost $0.012 to $0.050');
});

test('window_fill is the share of capacity in use', () => {
  const s = loopStage({ metrics: ['window_fill'] });
  const run = compileRun(s);
  assert.equal(BUILTIN_METRICS.window_fill.format, 'pct');
  assert.equal(run.steps[3].metrics.window_fill, 0.163);
});

test('a metric counts as changed only when its shown value changes', () => {
  const run = compileRun(loopStage({ metrics: ['window_fill'] }));
  assert.deepEqual(run.steps.map(x => x.changedMetrics), [['window_fill'], [], ['window_fill'], []]);
  assert.equal(run.steps[0].changed.at(-1), '~ Window used 0% to 15%');
  assert.equal(run.steps[2].changed.at(-1), '~ Window used 15% to 16%');
  assert.deepEqual(run.steps[3].changed, ['+ Tool error (3 tokens)']);
});

test('real bundle with window_fill: no step shows two equal numbers as a change', () => {
  const stageData = JSON.parse(readFileSync(BUNDLE, 'utf8')).stage;
  const run = compileRun({ ...stageData, metrics: ['window_fill', ...stageData.metrics] });
  for (const snap of run.steps) {
    assert.ok(!snap.changedMetrics.includes('window_fill'), `step ${snap.index + 1} marks window_fill changed`);
    assert.ok(!snap.changed.some(l => l.startsWith('~ Window used')), `step ${snap.index + 1}: ${snap.changed}`);
  }
});

test('one token is singular', () => {
  const s = stage([
    [ev('run.start', { system_tokens: 1, tools_tokens: 0, capacity: 100, origin: 'hand-written' }), ev('user.message', { text: 'a', tokens: 1 })],
    [ev('model.request', { tokens_in: 1, cached_tokens: 0, messages: [], tools: [] })],
    [ev('tool.result', { id: 'c1', ok: true, output: 'x', tokens: 1 })],
    [ev('context.compact', { replaced: ['e2'], summary_tokens: 1 })],
  ]);
  const run = compileRun(s);
  assert.deepEqual(run.steps[0].changed.slice(0, 2), ['+ System prompt (1 token)', '+ Your message (1 token)']);
  assert.deepEqual(run.steps[3].sequence.messages.map(m => m.label), ['message', 'window · 1 token', 'result · 1 token']);
  assert.equal(run.steps[2].changed[0], '+ Tool result (1 token)');
  assert.equal(run.steps[3].changed[0], '+ Summary (1 token)');
  assert.equal(run.steps[3].ledger.at(-1).label, 'summary · 1 token');
  assert.equal(defaultLabel({ type: 'context.compact', summary_tokens: 2 }), 'summary · 2 tokens');
});

test('context.compact that replaces no block in the window throws', () => {
  const s = stage([
    [ev('run.start', { system_tokens: 10, tools_tokens: 0, capacity: 100, origin: 'hand-written' }), ev('user.message', { text: 'a', tokens: 5 })],
    [ev('context.compact', { replaced: ['e7', 'e9'], summary_tokens: 3 })],
  ]);
  assert.throws(() => compileRun(s), (err) => err instanceof Error && err.message.includes('context.compact e3 replaces no block in the window'));
});

test('an authored changed list replaces the computed one', () => {
  const s = loopStage();
  s.steps[2].changed = ['The model asks for a file'];
  const run = compileRun(s);
  assert.deepEqual(run.steps[2].changed, ['The model asks for a file']);
});

test('numbers in labels and changed lines use thousands separators', () => {
  const s = stage([
    [ev('run.start', { system_tokens: 1200, tools_tokens: 0, capacity: 200000, origin: 'hand-written' })],
    [ev('model.request', { tokens_in: 1200, cached_tokens: 0, messages: [], tools: [] })],
  ]);
  const run = compileRun(s);
  assert.deepEqual(run.steps[0].changed, ['+ System prompt (1,200 tokens)', '~ Tokens in window 0 to 1,200']);
  assert.equal(run.steps[1].sequence.messages[0].label, 'window · 1,200 tokens');
});

test('cached flags stay until the next request', () => {
  const run = compileRun(loopStage());
  assert.deepEqual(run.steps[3].window.blocks.map(b => b.cached), [true, true, false, false, false]);
});

test('compileRun uses a variant by id and rejects an unknown one', () => {
  const s = loopStage();
  s.variants = [{ id: 'missing-file', label: 'The file is missing', steps: [s.steps[0]] }];
  const run = compileRun(s, 'missing-file');
  assert.equal(run.steps.length, 1);
  assert.throws(() => compileRun(s, 'nope'), (err) => err instanceof Error && /unknown variant/.test(err.message));
});

test('the run is deeply frozen and the input is left alone', () => {
  const s = loopStage();
  const run = compileRun(s);
  assert.throws(() => { run.steps[0].window.blocks[0].tokens = 5; }, TypeError);
  assert.throws(() => { run.steps[0].events[0].seq = 9; }, TypeError);
  assert.throws(() => { run.steps.push({}); }, TypeError);
  assert.ok(!Object.isFrozen(s.steps[0].events[0]));
  assert.notEqual(run.steps[0].window.blocks[0], run.steps[1].window.blocks[0]);
});

test('eventKind, eventActors and defaultLabel', () => {
  assert.equal(eventKind({ type: 'model.response', stop: 'refusal', tool_calls: [] }), 'error');
  assert.equal(eventKind({ type: 'model.response', stop: 'max_tokens', tool_calls: [] }), 'error');
  assert.equal(eventKind({ type: 'model.response', stop: 'end', tool_calls: [] }), 'model');
  assert.equal(eventKind({ type: 'tool.result', ok: true }), 'tool-result');
  assert.equal(eventKind({ type: 'assistant.deliver' }), 'model');
  assert.equal(eventKind({ type: 'context.append', kind: 'user' }), 'user');
  assert.equal(eventKind({ type: 'run.end' }), 'system');
  assert.deepEqual(eventActors({ type: 'tool.result' }), { from: 'tool', to: 'harness' });
  assert.deepEqual(eventActors({ type: 'assistant.deliver' }), { from: 'harness', to: 'user' });
  assert.equal(eventActors({ type: 'run.start' }), null);
  assert.equal(eventActors({ type: 'context.compact' }), null);
  assert.equal(defaultLabel({ type: 'model.response', stop: 'end', tool_calls: [] }), 'reply');
  assert.equal(defaultLabel({ type: 'tool.result', ok: true, tokens: 2400 }), 'result · 2,400 tokens');
  assert.equal(defaultLabel({ type: 'assistant.deliver' }), 'answer');
  assert.deepEqual(BUILTIN_METRICS.model_calls, { label: 'Model calls', format: 'int' });
});

function blocksBefore(snap, seq) {
  return snap.window.blocks.filter(b => b.id === 'system' || b.id === 'tools' || Number(b.id.slice(1)) < seq);
}

function checkAccounting(run) {
  const last = run.steps.at(-1);
  const requests = run.steps.flatMap(st => st.events).filter(e => e.type === 'model.request');
  assert.ok(requests.length > 0);
  for (const req of requests) {
    const sum = blocksBefore(last, req.seq).reduce((t, b) => t + b.tokens, 0);
    assert.equal(sum, req.tokens_in, `model.request e${req.seq}: window blocks sum to ${sum}, tokens_in is ${req.tokens_in}`);
  }
}

test('real bundle: the window agrees with the harness accounting', () => {
  const stageData = JSON.parse(readFileSync(BUNDLE, 'utf8')).stage;
  const run = compileRun(stageData);
  assert.equal(run.steps.length, 9);
  checkAccounting(run);
});

test('real bundle: the missing-file variant agrees too', () => {
  const stageData = JSON.parse(readFileSync(BUNDLE, 'utf8')).stage;
  const run = compileRun(stageData, 'missing-file');
  assert.equal(run.steps.length, 9);
  checkAccounting(run);
  assert.equal(run.steps.at(-1).ledger.length, 16);
  assert.equal(compileRun(stageData).steps.at(-1).ledger.length, 12);
});
