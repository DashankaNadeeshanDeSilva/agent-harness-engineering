import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRun } from '../core/run.js';
import { ledgerView } from './ledger.js';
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
