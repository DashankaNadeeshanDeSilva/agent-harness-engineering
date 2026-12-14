// node --test design/mockups/machine-room/room.layout.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRun, eventActors } from './course-core/run.js';
import { indexEvents, stationState, stepActors, tokenPieces, requestBlocks, stackLayout, MIN_TILE, frameFor, actorBoxes } from './room.layout.js';

const lesson = JSON.parse(readFileSync(new URL('./data/02-2.json', import.meta.url)));
const main = compileRun(lesson.stage);
const miss = compileRun(lesson.stage, 'missing-file');

function states(run) {
  const by = indexEvents(run);
  return run.steps.map(s => stationState(run, s, by));
}

test('requests carry the whole window and grow 119, 169, 216', () => {
  const st = states(main);
  assert.deepEqual(st[6].requests.map(r => r.tokens), [119, 169, 216]);
  assert.deepEqual(st[6].requests.map(r => r.blocks.reduce((s, b) => s + b.tokens, 0)), [119, 169, 216]);
  assert.deepEqual(states(miss)[7].requests.map(r => r.tokens), [119, 139, 205, 252]);
});

test('booth holds after a request and empties after a reply', () => {
  const st = states(main);
  assert.deepEqual(st.map(s => s.booth.state), ['empty', 'holding', 'empty', 'empty', 'holding', 'empty', 'holding', 'empty', 'empty']);
});

test('signal reads loop until the reply has no tool call', () => {
  assert.deepEqual(states(main).map(s => s.signal.state), ['loop', 'loop', 'loop', 'loop', 'loop', 'loop', 'loop', 'stop', 'stop']);
});

test('drawer opens only on steps that run a tool, and the error run marks it', () => {
  const st = states(main);
  assert.deepEqual(st.map(s => (s.drawer ? s.drawer.text : null)), [null, null, null, 'read_file tests/test_slugify.py', null, 'read_file slug/utils.py', null, null, null]);
  const m = states(miss);
  assert.equal(m[3].drawer.resultKind, 'error');
  assert.equal(m[8].runEnd.text, 'end · 4 turns');
  assert.equal(st[8].runEnd.text, 'end · 3 turns');
  assert.equal(st[8].desk.eventId, 'e13');
});

test('your message breaks into 7 pieces of about 4 characters', () => {
  const ev = main.steps[0].events.find(e => e.type === 'user.message');
  const p = tokenPieces(ev.text);
  assert.equal(p.length, ev.tokens);
  assert.ok(p.every(x => x.length <= 4));
});

test('tiles have a minimum height and stack in order', () => {
  const t = stackLayout(main.steps[8].window.blocks);
  assert.ok(t.every(x => x.h >= MIN_TILE));
  for (let i = 1; i < t.length; i++) assert.ok(Math.abs(t[i].z - (t[i - 1].z + t[i - 1].h)) < 1e-9);
  assert.deepEqual(requestBlocks(main.steps[0].window.blocks, 119).length, 3);
});

test('camera frames the actors a step touches', () => {
  const a = main.steps.map(s => [...stepActors(s.events, eventActors)].sort().join('+'));
  assert.deepEqual(a, ['harness+user', 'harness+model', 'harness+model', 'harness+tool', 'harness+model', 'harness+model+tool', 'harness+model', 'harness+model', 'harness+user']);
  const f = frameFor(new Set(['harness', 'user']), actorBoxes(3, 0), 400, 400, { pad: 16, minWidth: 300 });
  assert.ok(f.s > 0.5 && f.s < 2);
});
