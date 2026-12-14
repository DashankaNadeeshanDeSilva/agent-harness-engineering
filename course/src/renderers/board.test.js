import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRun } from '../core/run.js';
import { indexRun, boardState } from './board.layout.js';
import { slotText } from './board.js';

const BUNDLE = new URL('../../dist/data/lessons/02-2.json', import.meta.url);
const MAIN = compileRun(JSON.parse(readFileSync(BUNDLE, 'utf8')).stage);
const IX = indexRun(MAIN);
const at = (n) => boardState(IX, MAIN.steps[n - 1]);

test('the slot reading an exact bundle: its tokens and strips, and no note', () => {
  const st = at(2);
  assert.equal(st.reading.exact, true);
  assert.deepEqual(slotText(st), {
    slot: 'reading', label: `reading ${st.reading.tokens} est.`, sub: `${st.reading.slices.length} strips copied`, note: null,
  });
});

test('a bundle whose slices do not add up to the request says its slices are not to scale', () => {
  const st = { ...at(2), reading: { ...at(2).reading, exact: false } };
  assert.equal(slotText(st).note, 'slices not to scale');
  assert.equal(slotText(st).slot, 'reading');
});

test('one copied strip is counted in the singular', () => {
  const st = at(2);
  const one = { ...st, reading: { ...st.reading, slices: st.reading.slices.slice(0, 1) } };
  assert.equal(slotText(one).sub, '1 strip copied');
});

test('the empty slot says what it read last, or that nothing was sent', () => {
  assert.deepEqual(slotText(at(4)), { slot: 'empty', label: 'empty', sub: `last read ${at(4).lastRead} est.`, note: null });
  assert.deepEqual(slotText(at(1)), { slot: 'empty', label: 'empty', sub: 'nothing sent yet', note: null });
});

test('every step of the run: the slot reads exactly when boardState has a reading, and 02.2 needs no note', () => {
  for (const snap of MAIN.steps) {
    const st = boardState(IX, snap);
    const t = slotText(st);
    assert.equal(t.slot === 'reading', st.reading !== null, snap.id);
    assert.equal(t.note, null, snap.id);
  }
});
