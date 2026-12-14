import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STORE_KEY, createStore } from './store.js';

// An in-memory stand-in for localStorage.
function fake(initial) {
  const data = { ...initial };
  return {
    data,
    getItem(k) { return Object.hasOwn(data, k) ? data[k] : null; },
    setItem(k, v) { data[k] = String(v); },
  };
}

test('STORE_KEY', () => {
  assert.equal(STORE_KEY, 'ahc-v1');
});

test('store survives bad storage', () => {
  const throwing = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  for (const storage of [null, throwing, fake({'ahc-v1': '{not json'}), fake({'ahc-v1': '{"v":0,"passed":{"x":1}}'}), fake({'ahc-v1': '[]'})]) {
    const s = createStore(storage);
    assert.deepEqual(s.state().passed, {});
    s.markPassed('02.2', '2026-12-13T00:00:00Z');
    assert.equal(s.isPassed('02.2'), true);
  }
});

test('store survives storage with no methods, or that returns non-strings', () => {
  for (const storage of [undefined, {}, 'x', fake({'ahc-v1': 'null'}), fake({'ahc-v1': '42'}), fake({'ahc-v1': '"s"'}), { getItem() { return 42; }, setItem() {} }]) {
    const s = createStore(storage);
    s.markCheck('02.2', 'a');
    assert.deepEqual(s.checksDone('02.2'), ['a']);
  }
});

test('store starts fresh on a newer version too', () => {
  const s = createStore(fake({'ahc-v1': '{"v":2,"passed":{"x":"t"},"checks":{},"last":null,"prefs":{}}'}));
  assert.equal(s.isPassed('x'), false);
});

test('store round-trips', () => {
  const f = fake({}); createStore(f).markCheck('02.2', 'who-runs');
  assert.deepEqual(createStore(f).checksDone('02.2'), ['who-runs']);
});

test('a fresh store has the exact empty shape', () => {
  assert.deepEqual(createStore(null).state(), {v: 1, passed: {}, checks: {}, last: null, prefs: {}});
});

test('the stored JSON has the exact shape', () => {
  const f = fake({});
  const s = createStore(f);
  s.markPassed('02.2', '2026-12-13T00:00:00Z');
  s.markCheck('02.2', 'who-runs');
  s.setLast('from-one-call-to-a-loop', 4);
  s.setPref('theme', 'dark');
  assert.deepEqual(JSON.parse(f.data[STORE_KEY]), {
    v: 1,
    passed: {'02.2': '2026-12-13T00:00:00Z'},
    checks: {'02.2': {'who-runs': true}},
    last: {slug: 'from-one-call-to-a-loop', step: 4},
    prefs: {theme: 'dark'},
  });
});

test('a write uses only the one key', () => {
  const f = fake({});
  createStore(f).markCheck('a', 'b');
  assert.deepEqual(Object.keys(f.data), ['ahc-v1']);
});

test('a store whose writes throw keeps working in memory', () => {
  const f = fake({});
  f.setItem = () => { throw new Error('quota'); };
  const s = createStore(f);
  s.markCheck('02.2', 'a');
  s.markCheck('02.2', 'b');
  s.setLast('x', 2);
  s.setPref('speed', 1.5);
  assert.deepEqual(
    {checks: s.checksDone('02.2'), last: s.last(), speed: s.pref('speed', 1)},
    {checks: ['a', 'b'], last: {slug: 'x', step: 2}, speed: 1.5},
  );
});

test('checksDone lists each item once, in the order marked', () => {
  const s = createStore(null);
  s.markCheck('02.2', 'b');
  s.markCheck('02.2', 'a');
  s.markCheck('02.2', 'b');
  assert.deepEqual(s.checksDone('02.2'), ['b', 'a']);
});

test('checksDone of an unknown lesson is empty', () => {
  assert.deepEqual(createStore(null).checksDone('nope'), []);
});

test('isPassed of an unknown lesson is false', () => {
  assert.equal(createStore(null).isPassed('nope'), false);
});

test('inherited object names are not taken for stored ids', () => {
  const s = createStore(null);
  assert.deepEqual(
    {passed: s.isPassed('constructor'), checks: s.checksDone('toString'), pref: s.pref('hasOwnProperty', 'fb')},
    {passed: false, checks: [], pref: 'fb'},
  );
});

test('__proto__ as an id does not change any prototype', () => {
  const s = createStore(fake({'ahc-v1': '{"v":1,"passed":{"__proto__":{"polluted":"yes"}},"checks":{"__proto__":{"x":true}},"last":null,"prefs":{"__proto__":{"p":1}}}'}));
  s.markCheck('__proto__', 'y');
  s.markPassed('__proto__', 't');
  s.setPref('__proto__', 1);
  assert.equal(({}).polluted, undefined);
  assert.equal(Object.getPrototypeOf(s.state().passed), Object.prototype);
});

test('last is null until set, then the slug and step', () => {
  const s = createStore(null);
  const before = s.last();
  s.setLast('a-b', 3);
  assert.deepEqual([before, s.last()], [null, {slug: 'a-b', step: 3}]);
});

test('setLast stores step null when the step is not a positive integer', () => {
  const s = createStore(null);
  s.setLast('a-b', 0);
  assert.deepEqual(s.last(), {slug: 'a-b', step: null});
});

test('pref returns the fallback until set', () => {
  const s = createStore(null);
  const before = s.pref('theme', 'auto');
  s.setPref('theme', 'light');
  assert.deepEqual([before, s.pref('theme', 'auto')], ['auto', 'light']);
});

test('a v1 record with wrongly typed fields keeps the well-typed ones', () => {
  const s = createStore(fake({'ahc-v1': JSON.stringify({
    v: 1,
    passed: {ok: '2026-12-13T00:00:00Z', bad: 5},
    checks: {l: {a: true, b: false, c: 'yes'}, m: 'no'},
    last: {slug: 7, step: 2},
    prefs: [],
  })}));
  assert.deepEqual(s.state(), {v: 1, passed: {ok: '2026-12-13T00:00:00Z'}, checks: {l: {a: true}}, last: null, prefs: {}});
});

test('setPref ignores a value that does not survive a JSON round trip', () => {
  const cycle = {}; cycle.self = cycle;
  const f = fake({});
  const s = createStore(f);
  s.setPref('k', 'kept');
  for (const bad of [undefined, () => 1, 10n, cycle, Symbol('s')]) s.setPref('k', bad);
  assert.deepEqual({pref: s.pref('k', 'fb'), prefs: s.state().prefs}, {pref: 'kept', prefs: {k: 'kept'}});
});

test('after a bad setPref, markPassed still persists to storage', () => {
  const cycle = {}; cycle.self = cycle;
  const f = fake({});
  const s = createStore(f);
  for (const bad of [undefined, () => 1, 10n, cycle]) s.setPref(String(typeof bad), bad);
  s.markPassed('02.2', '2026-12-13T00:00:00Z');
  assert.deepEqual(JSON.parse(f.data[STORE_KEY]).passed, {'02.2': '2026-12-13T00:00:00Z'});
});

test('state() returns a copy', () => {
  const s = createStore(null);
  s.state().passed.x = 't';
  assert.equal(s.isPassed('x'), false);
});
