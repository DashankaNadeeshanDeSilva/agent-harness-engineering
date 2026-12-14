import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRun } from '../core/run.js';
import { gaugeLevel, windowScale, layoutWindow, blockTags, scaleText } from './window.layout.js';

const BUNDLE = new URL('../../dist/data/lessons/02-2.json', import.meta.url);
const STAGE_02_2 = JSON.parse(readFileSync(BUNDLE, 'utf8')).stage;
const RUN_02_2 = compileRun(STAGE_02_2);
const RUN_MISSING = compileRun(STAGE_02_2, 'missing-file');

function block(id, kind, tokens, extra = {}) {
  return { id, kind, label: id, tokens, cached: false, summary: false, ...extra };
}

test('gauge thresholds', () => assert.deepEqual([0, 0.59, 0.6, 0.84, 0.85, 1.2].map(gaugeLevel), ['ok', 'ok', 'warn', 'warn', 'hot', 'hot']));

test('windowScale takes the largest total and the most blocks in the run', () => {
  assert.deepEqual(windowScale(RUN_02_2), { scaleTokens: 291, maxBlocks: 8 });
  assert.deepEqual(windowScale(RUN_MISSING).maxBlocks, 10);
});

test('blocks fit and keep a minimum', () => {
  for (const run of [RUN_02_2, RUN_MISSING]) {
    const scale = windowScale(run);
    for (const snap of run.steps) {
      const L = layoutWindow(snap.window, { ...scale });
      assert.equal(L.blocks.length, snap.window.blocks.length);
      assert.ok(L.blocks.every(b => b.h >= 18));
      const last = L.blocks.at(-1); assert.ok(last.y + last.h <= 360 + 1e-6);
      assert.ok(L.blocks.every((b, i) => i === 0 || b.y >= L.blocks[i - 1].y + L.blocks[i - 1].h));
    }
  }
});

test('blocks stack from the top with the gap between', () => {
  const L = layoutWindow({ capacity: 1000, total: 30, blocks: [block('a', 'system', 10), block('b', 'user', 20)] },
    { height: 100, minBlock: 10, gap: 2, scaleTokens: 30, maxBlocks: 2 });
  // spare = 100 - 2 * 12 = 76
  assert.equal(L.blocks[0].y, 0);
  assert.ok(Math.abs(L.blocks[0].h - (10 + 76 * 10 / 30)) < 1e-9);
  assert.ok(Math.abs(L.blocks[1].y - (L.blocks[0].h + 2)) < 1e-9);
  assert.ok(Math.abs(L.blocks[1].h - (10 + 76 * 20 / 30)) < 1e-9);
});

test('bigger blocks are taller', () => {
  const L = layoutWindow({ capacity: 200000, total: 1100, blocks: [block('a', 'user', 100), block('b', 'tool-result', 1000)] },
    { scaleTokens: 1100, maxBlocks: 2 });
  assert.ok(L.blocks[1].h > L.blocks[0].h);
});

test('block fields come through from the window', () => {
  const win = { capacity: 1000, total: 150, blocks: [block('system', 'system', 100, { label: 'System prompt', cached: true }), block('e5', 'system', 50, { label: 'Summary', summary: true })] };
  const L = layoutWindow(win, { scaleTokens: 150, maxBlocks: 2 });
  assert.deepEqual(L.blocks.map(({ id, kind, label, tokens, cached, summary }) => ({ id, kind, label, tokens, cached, summary })), [
    { id: 'system', kind: 'system', label: 'System prompt', tokens: 100, cached: true, summary: false },
    { id: 'e5', kind: 'system', label: 'Summary', tokens: 50, cached: false, summary: true },
  ]);
});

test('fill and gauge', () => {
  const L = layoutWindow({ capacity: 1000, total: 700, blocks: [block('a', 'user', 700)] }, { scaleTokens: 700, maxBlocks: 1 });
  assert.equal(L.fill, 0.7);
  assert.equal(L.gauge, 'warn');
  const R = layoutWindow(RUN_02_2.steps.at(-1).window, windowScale(RUN_02_2));
  assert.equal(R.fill, 291 / 200000);
  assert.equal(R.gauge, 'ok');
});

test('used text', () => assert.equal(layoutWindow({capacity: 200000, total: 1234, blocks: []}, {scaleTokens: 1, maxBlocks: 1}).used, '1,234 of 200,000 tokens'));

test('no tokens, no capacity and an empty run do not divide by zero', () => {
  const L = layoutWindow({ capacity: 0, total: 0, blocks: [block('a', 'user', 0)] }, { scaleTokens: 0, maxBlocks: 1 });
  assert.equal(L.blocks[0].h, 18);
  assert.equal(L.fill, 0);
  assert.equal(L.gauge, 'ok');
  assert.deepEqual(windowScale({ steps: [] }), { scaleTokens: 0, maxBlocks: 0 });
});

test('more blocks than the scale allows still keep the minimum', () => {
  const blocks = Array.from({ length: 30 }, (_, i) => block('e' + i, 'user', 5));
  const L = layoutWindow({ capacity: 1000, total: 150, blocks }, { scaleTokens: 150, maxBlocks: 30 });
  assert.ok(L.blocks.every(b => b.h >= 18));
  assert.ok(L.blocks.every((b, i) => i === 0 || b.y >= L.blocks[i - 1].y + L.blocks[i - 1].h));
  // the column grows to fit: 30 * (18 + 2)
  assert.equal(L.height, 600);
  const last = L.blocks.at(-1); assert.ok(last.y + last.h <= L.height + 1e-6);
});

test('the column keeps its height when the blocks fit', () => {
  const scale = windowScale(RUN_02_2);
  for (const snap of RUN_02_2.steps) assert.equal(layoutWindow(snap.window, scale).height, 360);
});

test('scale text says what the column is scaled to', () => {
  assert.equal(scaleText(windowScale(RUN_02_2), RUN_02_2.capacity),
    "Scaled to this run's largest window (291 tokens), not to the 200,000-token capacity");
  assert.equal(scaleText(windowScale(RUN_MISSING), RUN_MISSING.capacity),
    "Scaled to this run's largest window (327 tokens), not to the 200,000-token capacity");
});

test('the cached and summary tags of a hand-made window', () => {
  const win = {
    capacity: 1000, total: 170,
    blocks: [
      block('system', 'system', 100, { label: 'System prompt', cached: true }),
      block('e3', 'system', 20, { label: 'Summary', summary: true, cached: true }),
      block('e4', 'user', 50, { label: 'Your message' }),
    ],
  };
  const L = layoutWindow(win, { scaleTokens: 170, maxBlocks: 3 });
  assert.deepEqual(L.blocks.map(blockTags), [['cached'], ['summary', 'cached'], []]);
});

test('lesson 02.2 caches nothing', () => {
  for (const snap of RUN_02_2.steps) {
    assert.ok(layoutWindow(snap.window, windowScale(RUN_02_2)).blocks.every(b => blockTags(b).length === 0));
  }
});
