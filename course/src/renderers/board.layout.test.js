import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRun } from '../core/run.js';
import { fmtInt } from '../core/format.js';
import {
  CODE, KIND_NAME, STATIONS, indexRun, blockText, bundleOf, boardState, activeStations,
  plateMetrics, rackView, eventDetail, lampText, RACK_MAX, slotScale, sliceHeights, stackHeight, tickMarks,
  metricDelta, rackMoreText,
} from './board.layout.js';

const BUNDLE = new URL('../../dist/data/lessons/02-2.json', import.meta.url);
const STAGE_02_2 = JSON.parse(readFileSync(BUNDLE, 'utf8')).stage;
const MAIN = compileRun(STAGE_02_2), MISS = compileRun(STAGE_02_2, 'missing-file');

// A compiled stage from a trace file: one step per group of `takes` events, in order.
function stageFromTrace(path, takes) {
  const text = readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
  const events = text.split('\n').filter(line => line.trim()).map(line => JSON.parse(line));
  assert.equal(takes.reduce((a, b) => a + b, 0), events.length, 'takes cover the trace');
  let at = 0;
  const steps = takes.map((n, i) => {
    const group = events.slice(at, at + n);
    at += n;
    return { id: 's' + (i + 1), name: 'Step ' + (i + 1), role: 'technique', caption: '', events: group,
      labels: {}, values: {}, changed: null, code: {} };
  });
  return { renderers: ['board'], origin: 'hand-written', metrics: ['model_calls', 'tool_calls', 'window_tokens'],
    steps, variants: [] };
}
const TOOL_END = compileRun(stageFromTrace('harness/traces/v00_tool_call.jsonl', [2, 1, 1, 1]));

test('codes and kind names cover the six kinds, and the stations are the four', () => {
  assert.deepEqual(CODE, { user: 'USR', model: 'MDL', 'tool-call': 'CALL', 'tool-result': 'RSLT', system: 'SYS', error: 'ERR' });
  assert.deepEqual(Object.keys(KIND_NAME), Object.keys(CODE));
  assert.equal(KIND_NAME['tool-result'], 'tool result');
  assert.deepEqual(STATIONS, ['you', 'window', 'model', 'tool']);
});

test('step 4 of the main run', () => {
  const st = boardState(indexRun(MAIN), MAIN.steps[3]);
  assert.deepEqual(st.blocks.map(b => b.id), ['system', 'tools', 'e2', 'e4', 'e6']);
  assert.equal(st.total, 169);
  assert.deepEqual(st.blocks.filter(b => b.isNew).map(b => b.id), ['e6']);
  assert.equal(st.reading, null); assert.equal(st.lamp, 'loop');
  assert.deepEqual(st.printer, { eventId: 'e5', name: 'read_file', args: 'tests/test_slugify.py' });
  assert.deepEqual([...activeStations(MAIN.steps[3])].sort(), ['tool', 'window']);
});

test('a block carries its code, its first step and isNew only on that step', () => {
  const ix = indexRun(MAIN);
  const first = boardState(ix, MAIN.steps[0]);
  assert.deepEqual(first.blocks.map(b => [b.id, b.code, b.step, b.isNew]),
    [['system', 'SYS', 1, true], ['tools', 'SYS', 1, true], ['e2', 'USR', 1, true]]);
  const later = boardState(ix, MAIN.steps[4]);
  assert.ok(later.blocks.every(b => !b.isNew));
  assert.deepEqual(later.blocks.map(b => b.step), [1, 1, 1, 3, 4]);
  for (const run of [MAIN, MISS, TOOL_END]) {
    const rix = indexRun(run);
    for (const snap of run.steps) for (const b of boardState(rix, snap).blocks) assert.equal(b.code, CODE[b.kind], b.id);
  }
});

test('the rack strips are exactly the snapshot window blocks, in order', () => {
  for (const run of [MAIN, MISS, TOOL_END]) {
    const ix = indexRun(run);
    for (const snap of run.steps) {
      const st = boardState(ix, snap);
      assert.deepEqual(st.blocks.map(b => [b.id, b.kind, b.label, b.tokens, b.cached]),
        snap.window.blocks.map(b => [b.id, b.kind, b.label, b.tokens, b.cached]));
      assert.equal(st.total, snap.window.total);
      assert.equal(st.step, snap.index + 1);
    }
  }
});

test('the slot reads while the latest request has no later response, and its bundle holds exactly what was sent', () => {
  for (const run of [MAIN, MISS]) {
    const ix = indexRun(run);
    let reads = 0;
    run.steps.forEach((snap, i) => {
      const st = boardState(ix, snap);
      const sofar = run.steps.slice(0, i + 1).flatMap(s => s.events);
      const lastReq = sofar.filter(e => e.type === 'model.request').at(-1);
      const open = !!lastReq && !sofar.some(e => e.type === 'model.response' && e.seq > lastReq.seq);
      assert.equal(st.reading !== null, open, snap.id);
      if (st.reading) {
        reads += 1;
        assert.equal(st.reading.eventId, 'e' + lastReq.seq);
        assert.equal(st.reading.exact, true, snap.id);
        assert.equal(st.reading.slices.reduce((n, b) => n + b.tokens, 0), st.reading.tokens);
      }
    });
    assert.ok(reads > 0);
  }
});

test('the reading request is the latest one, with its event id and size', () => {
  const st = boardState(indexRun(MAIN), MAIN.steps[4]);
  assert.equal(st.reading.eventId, 'e7');
  assert.equal(st.reading.tokens, MAIN.steps[4].ledger.find(r => r.eventId === 'e7').tokens);
  assert.equal(st.reading.step, 5);
  assert.deepEqual(st.ticks, [MAIN.steps[4].ledger.find(r => r.eventId === 'e3').tokens]);
  assert.equal(st.lastRead, null);
});

test('the last step: STOP, the run end and the delivered answer', () => {
  const st = boardState(indexRun(MAIN), MAIN.steps[8]);
  assert.equal(st.lamp, 'stop');
  assert.deepEqual(st.runEnd, { eventId: 'e14', reason: 'end', turns: 3 });
  assert.equal(st.delivered.eventId, 'e13');
  assert.equal(st.delivered.text, MAIN.steps[8].events.find(e => e.type === 'assistant.deliver').text);
  assert.equal(st.ticks.length, 2); assert.equal(st.lastRead, MAIN.steps[8].ledger.filter(r => r.to === 'model').at(-1).tokens);
});

test('no run end and no answer before the run reaches them', () => {
  const ix = indexRun(MAIN);
  for (const snap of MAIN.steps.slice(0, 8)) {
    const st = boardState(ix, snap);
    assert.equal(st.runEnd, null, snap.id); assert.equal(st.delivered, null, snap.id);
  }
});

test('the lamp: LOOP until a reply has no tool call', () => {
  const ix = indexRun(MAIN);
  assert.deepEqual(MAIN.steps.map(s => boardState(ix, s).lamp),
    ['loop', 'loop', 'loop', 'loop', 'loop', 'loop', 'loop', 'stop', 'stop']);
});

test('a run that ends on a tool call shows STOP and leaves the call unanswered', () => {
  const run = TOOL_END;
  const st = boardState(indexRun(run), run.steps.at(-1));
  assert.equal(st.lamp, 'stop'); assert.equal(st.runEnd.reason, 'tool_call');
  assert.equal(st.printer, null); assert.equal(st.blocks.at(-1).kind, 'tool-call');
  // One step earlier the reply asked for a tool call and the run had not ended: LOOP.
  assert.equal(boardState(indexRun(run), run.steps[2]).lamp, 'loop');
});

test('a run that ends on the turn limit shows STOP', () => {
  const stage = stageFromTrace('harness/traces/v00_tool_call.jsonl', [2, 1, 1, 1]);
  stage.steps[3].events = [{ seq: 5, type: 'run.end', reason: 'max_turns', turns: 1 }];
  const run = compileRun(stage);
  const st = boardState(indexRun(run), run.steps.at(-1));
  assert.equal(st.lamp, 'stop'); assert.equal(st.runEnd.reason, 'max_turns');
});

const tb = (id, tokens) => ({ id, tokens });
const ids = bundle => bundle.slices.map(x => x.id);

test('bundleOf takes the leading blocks that add up to the token count, exactly', () => {
  const blocks = [tb('a', 10), tb('b', 20), tb('c', 5)];
  assert.deepEqual(ids(bundleOf(blocks, 30)), ['a', 'b']); assert.equal(bundleOf(blocks, 30).exact, true);
  assert.deepEqual(ids(bundleOf(blocks, 35)), ['a', 'b', 'c']); assert.equal(bundleOf(blocks, 35).exact, true);
  assert.deepEqual(bundleOf(blocks, 0), { slices: [], exact: true });
});

test('bundleOf marks a bundle that no leading run of blocks adds up to', () => {
  const blocks = [tb('a', 50), tb('b', 20), tb('c', 10)];
  // 75 falls inside c: the bundle runs up to and including the block that reaches it.
  assert.deepEqual(ids(bundleOf(blocks, 75)), ['a', 'b', 'c']); assert.equal(bundleOf(blocks, 75).exact, false);
  assert.deepEqual(ids(bundleOf(blocks, 60)), ['a', 'b']); assert.equal(bundleOf(blocks, 60).exact, false);
  // More than the window holds: every block, and still not exact.
  assert.deepEqual(ids(bundleOf(blocks, 95)), ['a', 'b', 'c']); assert.equal(bundleOf(blocks, 95).exact, false);
  assert.deepEqual(bundleOf([], 5), { slices: [], exact: false });
});

// A run whose first reply stops on max_tokens with no tool call, and the harness asks again.
function continuationStage(secondTokensIn) {
  const req = (seq, tokens_in) => ({ seq, type: 'model.request', tokens_in, cached_tokens: 0, messages: [], tools: [] });
  const step = (n, events) => ({ id: 's' + n, name: 'Step ' + n, role: 'technique', caption: '', events,
    labels: {}, values: {}, changed: null, code: {} });
  return { renderers: ['board'], origin: 'authored', metrics: ['model_calls', 'tool_calls', 'window_tokens'], variants: [],
    steps: [
      step(1, [{ seq: 1, type: 'run.start', system_tokens: 20, tools_tokens: 30, capacity: 1000, origin: 'authored' },
        { seq: 2, type: 'user.message', text: 'hi', tokens: 10 }]),
      step(2, [req(3, 60)]),
      step(3, [{ seq: 4, type: 'model.response', stop: 'max_tokens', text: 'partial', tool_calls: [], tokens_out: 50 }]),
      step(4, [req(5, secondTokensIn)]),
    ] };
}

test('a continuation request after a reply with no tool call lights LOOP while the model reads', () => {
  const run = compileRun(continuationStage(110));
  const ix = indexRun(run);
  assert.deepEqual(run.steps.map(s => boardState(ix, s).lamp), ['loop', 'loop', 'stop', 'loop']);
  const st = boardState(ix, run.steps[3]);
  assert.equal(st.reading.tokens, 110); assert.equal(st.reading.exact, true);
  assert.equal(lampText(st), 'Loop lamp: LOOP is lit, the loop goes on.');
});

test('a reading request whose size matches no leading blocks is marked not exact', () => {
  const run = compileRun(continuationStage(75));
  const st = boardState(indexRun(run), run.steps[3]);
  assert.equal(st.reading.tokens, 75); assert.equal(st.reading.exact, false);
  // Running totals 20, 50, 60, 110: e4 is the first block to reach 75, so the bundle ends there.
  assert.deepEqual(st.reading.slices.map(b => b.id), ['system', 'tools', 'e2', 'e4']);
});

test('run.end still forces STOP while a request is unanswered', () => {
  const stage = continuationStage(110);
  stage.steps.push({ ...stage.steps[3], id: 's5', name: 'Step 5', events: [{ seq: 6, type: 'run.end', reason: 'error', turns: 2 }] });
  const run = compileRun(stage);
  const st = boardState(indexRun(run), run.steps[4]);
  assert.notEqual(st.reading, null); assert.equal(st.lamp, 'stop');
});

test('activeStations', () => {
  assert.deepEqual([...activeStations(MAIN.steps[0])].sort(), ['window', 'you']);
  assert.deepEqual([...activeStations(MAIN.steps[1])].sort(), ['model', 'window']);
  assert.deepEqual([...activeStations(MAIN.steps[8])].sort(), ['window', 'you']);
  assert.deepEqual([...activeStations({ events: [{ seq: 9, type: 'run.end', reason: 'end', turns: 1 }] })], ['window']);
});

test('plateMetrics keeps every metric', () => assert.deepEqual(
  plateMetrics([{ id: 'model_calls' }, { id: 'tool_calls' }, { id: 'window_tokens' }, { id: 'window_fill' }, { id: 'cost' }]),
  { window: ['window_tokens'], model: ['model_calls'], tool: ['tool_calls'], extra: ['window_fill', 'cost'] }));

test('plateMetrics with only extras leaves the plates empty', () => assert.deepEqual(
  plateMetrics([{ id: 'cost' }]), { window: [], model: [], tool: [], extra: ['cost'] }));

test('rackView', () => {
  const blocks = MISS.steps.at(-1).window.blocks;
  assert.deepEqual(rackView(blocks, 3), { shown: blocks.slice(-3), hidden: blocks.length - 3 });
  assert.deepEqual(rackView(blocks.slice(0, 2), 8), { shown: blocks.slice(0, 2), hidden: 0 });
  assert.deepEqual(rackView(blocks, blocks.length), { shown: blocks.slice(), hidden: 0 });
  assert.deepEqual(rackView(blocks, 0), { shown: [], hidden: blocks.length });
  assert.deepEqual(rackView([], 8), { shown: [], hidden: 0 });
  assert.deepEqual(rackView(blocks, undefined), { shown: blocks.slice(), hidden: 0 });
});

test('eventDetail of the first request', () => {
  const ix = indexRun(MAIN), row = MAIN.steps[1].ledger.find(r => r.eventId === 'e3');
  const d = eventDetail(ix, row);
  assert.equal(d.text, '2 messages and 1 tool definition, sent whole.');
  assert.deepEqual(d.fields.map(f => f[0]), ['event', 'kind', 'tokens', 'step']);
  assert.equal(d.fields[1][1], 'window copy');
  assert.equal(d.fields[2][1], fmtInt(row.tokens) + ' est.');
  assert.equal(d.fields[3][1], '2 · ' + MAIN.steps[1].name);
});

test('eventDetail counts one message and no tools in the singular and plural', () => {
  const stage = stageFromTrace('harness/traces/v00_tool_call.jsonl', [2, 1, 1, 1]);
  const req = stage.steps[1].events[0];
  stage.steps[1].events = [{ ...req, messages: req.messages.slice(0, 1), tools: [] }];
  const run = compileRun(stage);
  const row = run.steps[1].ledger.find(r => r.eventId === 'e3');
  assert.equal(eventDetail(indexRun(run), row).text, '1 message and 0 tool definitions, sent whole.');
});

test('eventDetail of a tool call and a tool result', () => {
  const ix = indexRun(MAIN), ledger = MAIN.steps.at(-1).ledger;
  const call = eventDetail(ix, ledger.find(r => r.eventId === 'e5'));
  assert.equal(call.text, 'read_file {"path":"tests/test_slugify.py"}');
  assert.equal(call.fields[1][1], 'CALL · tool call');
  const result = eventDetail(ix, ledger.find(r => r.eventId === 'e6'));
  assert.equal(result.text, MAIN.steps[3].events.find(e => e.seq === 6).output);
  assert.equal(result.fields[1][1], 'RSLT · tool result');
});

test('blockText prints what each strip holds', () => {
  const ix = indexRun(MAIN), req = MAIN.steps[1].events[0];
  assert.equal(blockText(ix, { id: 'system', label: 'System prompt' }), req.messages.find(m => m.role === 'system').text);
  assert.equal(blockText(ix, { id: 'tools', label: 'Tool definitions' }), req.tools.map(t => `${t.name}: ${t.description}`).join('\n'));
  assert.equal(blockText(ix, { id: 'e2', label: 'Your message' }), MAIN.steps[0].events.find(e => e.seq === 2).text);
  assert.ok(blockText(ix, { id: 'e4', label: 'x' }).includes('read_file {"path":"tests/test_slugify.py"}'));
  assert.equal(blockText(ix, { id: 'e99', label: 'Summary', summary: true }), 'Summary');
});

test('blockText of a summary block is its label', () => {
  const stage = stageFromTrace('harness/traces/v00_tool_call.jsonl', [2, 1, 1, 1]);
  stage.steps[3].events = [{ seq: 5, type: 'context.compact', replaced: ['e2'], summary_tokens: 3 }];
  const run = compileRun(stage);
  const ix = indexRun(run);
  const summary = run.steps.at(-1).window.blocks.find(b => b.summary);
  assert.equal(blockText(ix, summary), 'Summary');
});

test('lampText', () => {
  assert.equal(lampText({ lamp: 'loop', runEnd: null }), 'Loop lamp: LOOP is lit, the loop goes on.');
  assert.equal(lampText({ lamp: 'stop', runEnd: null }), 'Loop lamp: STOP is lit, the last reply had no tool call.');
  assert.equal(lampText({ lamp: 'stop', runEnd: { eventId: 'e5', reason: 'tool_call', turns: 1 } }),
    'Loop lamp: STOP is lit, the run ended with stop reason tool_call.');
});

test('no board text uses an arrow or approx glyph', () => {
  const bad = /[→≈]/;
  for (const run of [MAIN, MISS, TOOL_END]) {
    const ix = indexRun(run);
    for (const snap of run.steps) {
      const st = boardState(ix, snap);
      assert.doesNotMatch(lampText(st), bad);
      for (const b of st.blocks) assert.doesNotMatch(blockText(ix, b) + b.label + b.code, bad, b.id);
      for (const row of snap.ledger) {
        const d = eventDetail(ix, row);
        assert.doesNotMatch(d.text, bad, row.eventId);
        for (const [name, value] of d.fields) assert.doesNotMatch(name + value, bad, row.eventId);
      }
      if (st.printer) assert.doesNotMatch(st.printer.name + st.printer.args, bad);
      if (st.delivered) assert.doesNotMatch(st.delivered.text, bad);
    }
  }
});

test('the rack caps: 16 strips wide, 8 narrow', () => {
  assert.deepEqual(RACK_MAX, { wide: 16, narrow: 8 });
  assert.ok(Object.isFrozen(RACK_MAX));
  const blocks = MISS.steps.at(-1).window.blocks;
  assert.equal(rackView(blocks, RACK_MAX.narrow).hidden, Math.max(0, blocks.length - 8));
  assert.ok(blocks.length > 8, 'the missing-file run overflows the narrow rack');
});

test('slotScale: the run\'s largest window fills the well, with headroom and a floor', () => {
  assert.equal(slotScale(142, 100), 128 / 108);
  assert.equal(slotScale(40, 100), 60 / 108);
  assert.equal(slotScale(0, 0), 60 / 1.08);
});

test('slice heights follow tokens, never under 2 px, rounded as drawn', () => {
  const blocks = [{ tokens: 100 }, { tokens: 1 }, { tokens: 33 }];
  assert.deepEqual(sliceHeights(blocks, 0.5), [50, 2, 16.5]);
  assert.deepEqual(sliceHeights(blocks, 1 / 3), [33.3, 2, 11]);
});

test('stackHeight adds the 1 px gaps between slices', () => {
  const blocks = [{ tokens: 100 }, { tokens: 1 }, { tokens: 33 }];
  assert.equal(stackHeight(blocks, 0.5), 50 + 2 + 16.5 + 2);
  assert.equal(stackHeight([], 0.5), 0);
});

test('a tick stands where the top of its earlier bundle stood, in the drawn slices', () => {
  for (const run of [MAIN, MISS]) {
    const ix = indexRun(run);
    const k = slotScale(142, ix.max);
    for (const snap of run.steps) {
      const st = boardState(ix, snap);
      const marks = tickMarks(st.blocks, st.ticks, k);
      assert.equal(marks.length, st.ticks.length);
      marks.forEach((m, i) => {
        const { slices } = bundleOf(st.blocks, st.ticks[i]);
        assert.equal(m.tokens, st.ticks[i]);
        assert.equal(m.label, `${fmtInt(st.ticks[i])} est.`);
        assert.equal(m.bottom, Number((7 + stackHeight(slices, k)).toFixed(1)), snap.id);
      });
    }
  }
  // Within the step that reads, the tick of the earlier request sits under the top of the bundle.
  const ix = indexRun(MAIN);
  const st = boardState(ix, MAIN.steps[4]);
  const k = slotScale(142, ix.max);
  const [mark] = tickMarks(st.blocks, st.ticks, k);
  assert.ok(mark.bottom < 7 + stackHeight(st.reading.slices, k));
});

test('a tick whose tokens match no leading blocks falls back to the plain scale', () => {
  const blocks = [{ tokens: 10 }, { tokens: 10 }];
  assert.deepEqual(tickMarks(blocks, [15], 2), [{ tokens: 15, bottom: 37, label: '15 est.' }]);
  assert.equal(tickMarks(blocks, [1234], 0)[0].label, '1,234 est.');
});

test('metricDelta: the change from the step before, only for a changed counted metric', () => {
  assert.equal(metricDelta(169, 120, 'int', true), '+49');
  assert.equal(metricDelta(3, undefined, 'int', true), '+3');
  assert.equal(metricDelta(100, 1100, 'int', true), '-1,000');
  assert.equal(metricDelta(0, 0, 'int', true), '+0');
  assert.equal(metricDelta(169, 120, 'int', false), '');
  assert.equal(metricDelta(0.5, 0.25, 'pct', true), '');
  assert.equal(metricDelta(null, 3, 'int', true), '');
  for (const run of [MAIN, MISS]) {
    run.steps.forEach((snap, i) => {
      const before = i ? run.steps[i - 1].metrics : {};
      for (const id of snap.changedMetrics) {
        if (typeof snap.metrics[id] !== 'number') continue;
        const d = metricDelta(snap.metrics[id], before[id], 'int', true);
        assert.equal(Number(d.replace(/,/g, '')), snap.metrics[id] - (before[id] || 0));
      }
    });
  }
});

test('rackMoreText names the strips the rack hides', () => {
  assert.equal(rackMoreText(0), '');
  assert.equal(rackMoreText(1), '+1 earlier strip');
  assert.equal(rackMoreText(4), '+4 earlier strips');
  assert.equal(rackMoreText(1200), '+1,200 earlier strips');
});
