import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, formatHash } from './router.js';

test('parseHash', () => {
  const slugs = ['from-one-call-to-a-loop'];
  assert.deepEqual(parseHash('#from-one-call-to-a-loop-s4', slugs), {view: 'lesson', slug: 'from-one-call-to-a-loop', step: 4});
  assert.deepEqual(parseHash('#from-one-call-to-a-loop', slugs), {view: 'lesson', slug: 'from-one-call-to-a-loop', step: null});
  assert.deepEqual(parseHash('#from-one-call-to-a-loop-s0', slugs), {view: 'lesson', slug: 'from-one-call-to-a-loop', step: null});
  assert.deepEqual(parseHash('#from-one-call-to-a-loop-s99', slugs).step, 99);      // the stage clamps it, Task 14
  for (const h of ['', '#', '#home', '#nope', '#nope-s3', '#settings', '#/x?y=1', '#FROM-ONE-CALL-TO-A-LOOP'])
    assert.deepEqual(parseHash(h, slugs), {view: 'home'}, h);
  assert.equal(formatHash({view: 'lesson', slug: 'from-one-call-to-a-loop', step: 4}), 'from-one-call-to-a-loop-s4');
});

test('parseHash accepts a hash without the leading #', () => {
  assert.deepEqual(parseHash('a-b-s2', ['a-b']), {view: 'lesson', slug: 'a-b', step: 2});
});

test('parseHash reads leading zeros in the step', () => {
  assert.deepEqual(parseHash('#a-b-s04', ['a-b']), {view: 'lesson', slug: 'a-b', step: 4});
});

test('parseHash gives MAX_SAFE_INTEGER for a step too large to be a safe integer, so the stage clamps it to the last step', () => {
  assert.deepEqual(parseHash('#a-b-s99999999999999999999', ['a-b']), {view: 'lesson', slug: 'a-b', step: Number.MAX_SAFE_INTEGER});
});

test('parseHash gives step null for step 0 written with several zeros', () => {
  assert.deepEqual(parseHash('#a-b-s000', ['a-b']), {view: 'lesson', slug: 'a-b', step: null});
});

test('#home routes home even when home is in the slug list', () => {
  assert.deepEqual(parseHash('#home', ['home']), {view: 'home'});
});

test('parseHash routes home when the slug list holds a slug the rules forbid', () => {
  const bad = ['settings', 'sidebar', 'customize', 'upgrade', 'downloads', 'comment-12', 'lesson-s3', 'Upper', 'a--b', '-a', 'a-', 'a_b'];
  for (const s of bad) assert.deepEqual(parseHash('#' + s, bad), {view: 'home'}, s);
});

test('parseHash routes every malformed hash home', () => {
  const slugs = ['a-b'];
  for (const h of ['#a-b-s', '#a-b-s-1', '#a-b-s1.5', '#a-b-s1x', '#a-b-s 1', '#a-b ', ' #a-b', '##a-b', '#a-b/', '#a%2Db', '#a-b-s4-s2', '#comment-a-b'])
    assert.deepEqual(parseHash(h, slugs), {view: 'home'}, h);
});

test('parseHash never throws on bad arguments', () => {
  for (const [h, s] of [[undefined, ['a']], [null, ['a']], [42, ['a']], [{}, ['a']], ['#a', null], ['#a', undefined], ['#a', 'a'], ['#a', {}]])
    assert.deepEqual(parseHash(h, s), {view: 'home'});
});

test('parseHash does not treat inherited names as slugs', () => {
  assert.deepEqual(parseHash('#constructor', []), {view: 'home'});
});

test('formatHash', () => {
  assert.equal(formatHash({view: 'home'}), 'home');
  assert.equal(formatHash({view: 'lesson', slug: 'a-b', step: null}), 'a-b');
  assert.equal(formatHash({view: 'lesson', slug: 'a-b'}), 'a-b');
  assert.equal(formatHash({view: 'lesson', slug: 'a-b', step: 1}), 'a-b-s1');
});

test('formatHash drops a step that is not a positive integer', () => {
  for (const step of [0, -1, 1.5, NaN, '3'])
    assert.equal(formatHash({view: 'lesson', slug: 'a-b', step}), 'a-b', String(step));
});

test('formatHash gives home for a route it cannot write', () => {
  for (const r of [null, undefined, {}, {view: 'lesson'}, {view: 'lesson', slug: 'settings'}, {view: 'lesson', slug: 'Bad Slug'}, {view: 'other'}])
    assert.equal(formatHash(r), 'home', JSON.stringify(r));
});

test('formatHash and parseHash round-trip', () => {
  const slugs = ['a-b', 'c'];
  for (const r of [{view: 'home'}, {view: 'lesson', slug: 'a-b', step: null}, {view: 'lesson', slug: 'c', step: 7}])
    assert.deepEqual(parseHash('#' + formatHash(r), slugs), r);
});
