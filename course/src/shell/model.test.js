import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStore } from '../core/store.js';
import { homeModel, lessonBySlug, lessonRouteAction, shownCounts } from './model.js';

// The real course index, written by `make build`.
const INDEX = JSON.parse(readFileSync(new URL('../../dist/data/index.json', import.meta.url), 'utf8'));

function storeWith(fields) {
  const text = JSON.stringify({ v: 1, passed: {}, checks: {}, last: null, prefs: {}, ...fields });
  return createStore({ getItem: () => text, setItem() {} });
}

function lessons(m) {
  return m.parts.flatMap((p) => p.modules.flatMap((mod) => mod.lessons));
}

test('homeModel', () => {
  const m = homeModel(INDEX, storeWith({passed: {'02.2': 'x'}, last: {slug: 'from-one-call-to-a-loop', step: 4}}), 'core');
  assert.deepEqual(m.progress, {corePassed: 1, coreTotal: 64, passed: 1, total: 130});
  assert.equal(m.resume.slug, 'from-one-call-to-a-loop');
  assert.equal(m.parts[0].modules[0].lessons.filter(l => l.shown).length, 4);     // module 01 has four core lessons
  assert.equal(homeModel(INDEX, storeWith({}), 'all').resume, null);
});

test('homeModel keeps the index fields and adds passed and shown', () => {
  const m = homeModel(INDEX, storeWith({passed: {'02.2': 'x'}}), 'all');
  const all = lessons(m);
  assert.equal(all.length, 130);
  assert.ok(all.every((l) => l.shown));
  const l = all.find((x) => x.id === '02.2');
  assert.equal(l.passed, true);
  assert.equal(l.slug, 'from-one-call-to-a-loop');
  assert.equal(l.tier, 'core');
  assert.equal(all.find((x) => x.id === '01.1').passed, false);
  assert.deepEqual(m.parts.map((p) => p.n), [1, 2, 3, 4, 5, 6]);
  assert.equal(m.parts[0].modules[0].id, '01');
});

test('homeModel filters by each tier, and an unknown tier shows all', () => {
  const store = storeWith({});
  const count = (tier) => lessons(homeModel(INDEX, store, tier)).filter((l) => l.shown).length;
  assert.deepEqual(['all', 'core', 'depth', 'specialist', 'nope', undefined].map(count), [130, 64, 45, 21, 130, 130]);
});

test('resume gives the step and title, and is null for a lesson that is not available', () => {
  const m = homeModel(INDEX, storeWith({last: {slug: 'from-one-call-to-a-loop', step: 4}}), 'all');
  assert.deepEqual(m.resume, {slug: 'from-one-call-to-a-loop', step: 4, title: 'From one call to a loop'});
  for (const slug of ['nope', 'tokens-and-the-context-window', '__proto__'])
    assert.equal(homeModel(INDEX, storeWith({last: {slug, step: 1}}), 'all').resume, null, slug);
});

test('a passed lesson that is not core counts overall only', () => {
  const depth = lessons(homeModel(INDEX, storeWith({}), 'depth')).find((l) => l.shown);
  const m = homeModel(INDEX, storeWith({passed: {[depth.id]: 'x', 'not-a-lesson': 'x'}}), 'all');
  assert.deepEqual(m.progress, {corePassed: 0, coreTotal: 64, passed: 1, total: 130});
});

test('lessonBySlug', () => {
  assert.equal(lessonBySlug(INDEX, 'from-one-call-to-a-loop').id, '02.2');
  for (const slug of ['nope', '', null, undefined, 'tokens-and-the-context-window'])
    assert.equal(lessonBySlug(INDEX, slug), null, String(slug));
});

test('parts and modules say whether anything in them is shown', () => {
  const m = homeModel(INDEX, storeWith({}), 'specialist');
  for (const p of m.parts) {
    assert.equal(p.shown, p.modules.some((mod) => mod.shown), `part ${p.n}`);
    for (const mod of p.modules) assert.equal(mod.shown, mod.lessons.some((l) => l.shown), `module ${mod.id}`);
  }
  assert.equal(m.parts[0].shown, false);   // Part 1 has no Specialist lesson
  assert.equal(m.parts[3].shown, false);   // nor does Part 4
  assert.ok(homeModel(INDEX, storeWith({}), 'all').parts.every((p) => p.shown));
});

test('lessonRouteAction', () => {
  const lesson = (slug, step = null) => ({view: 'lesson', slug, step});
  assert.equal(lessonRouteAction(null, {view: 'home'}), 'home');
  assert.equal(lessonRouteAction({slug: 'a', status: 'ready'}, {view: 'home'}), 'home');
  assert.equal(lessonRouteAction(null, lesson('a')), 'open');
  assert.equal(lessonRouteAction({slug: 'b', status: 'ready'}, lesson('a', 3)), 'open');
  assert.equal(lessonRouteAction({slug: 'a', status: 'ready'}, lesson('a', 3)), 'step');      // Task 14's stage handles it
  assert.equal(lessonRouteAction({slug: 'a', status: 'loading'}, lesson('a', 3)), 'remember');
  assert.equal(lessonRouteAction({slug: 'a', status: 'failed'}, lesson('a', 3)), 'open');     // retry
});

function find(m, id) {
  return lessons(m).find((l) => l.id === id);
}

test('map states', () => {
  const m = homeModel(INDEX, storeWith({passed: {'02.2': 'x'}, last: {slug: 'from-one-call-to-a-loop', step: 4}}), 'all');
  assert.equal(find(m, '02.2').state, 'current');
  assert.equal(find(m, '01.1').state, 'blank');
  assert.equal(m.parts.flatMap(p => p.modules).find(x => x.id === '02').current, true);
  const fresh = homeModel(INDEX, storeWith({}), 'all');
  assert.equal(find(fresh, '02.2').state, 'written');
  assert.deepEqual(fresh.start, {slug: 'from-one-call-to-a-loop', title: 'From one call to a loop', id: '02.2'});
  assert.equal(fresh.parts.length, 6);
  assert.equal(fresh.parts.flatMap(p => p.modules).length, 19);
});

test('a passed lesson that is not the resume lesson is passed; only one module is current', () => {
  const m = homeModel(INDEX, storeWith({passed: {'02.2': 'x'}}), 'all');
  assert.equal(find(m, '02.2').state, 'passed');
  const mods = m.parts.flatMap((p) => p.modules);
  assert.ok(mods.every((mod) => mod.current === false), 'no resume, no current module');
  const r = homeModel(INDEX, storeWith({last: {slug: 'from-one-call-to-a-loop', step: 2}}), 'core');
  assert.deepEqual(r.parts.flatMap((p) => p.modules).filter((mod) => mod.current).map((mod) => mod.id), ['02']);
  assert.equal(lessons(r).filter((l) => l.state === 'current').length, 1);
});

test('the map state ignores the tier filter, and a stale resume makes nothing current', () => {
  const states = (tier, fields) => lessons(homeModel(INDEX, storeWith(fields), tier)).map((l) => l.state);
  assert.deepEqual(states('specialist', {}), states('all', {}));
  const stale = homeModel(INDEX, storeWith({last: {slug: 'nope', step: 3}}), 'all');
  assert.equal(lessons(stale).filter((l) => l.state === 'current').length, 0);
  assert.equal(find(stale, '02.2').state, 'written');
  assert.ok(lessons(stale).filter((l) => !l.available).every((l) => l.state === 'blank'));
});

test('start is null when nothing is written', () => {
  assert.equal(homeModel({parts: []}, storeWith({}), 'all').start, null);
  assert.equal(homeModel(null, storeWith({}), 'all').start, null);
});

test('on narrow screens only one bay starts open: the current module, else the Start lesson module', () => {
  const openIds = (m) => m.parts.flatMap((p) => p.modules).filter((mod) => mod.open).map((mod) => mod.id);
  assert.deepEqual(openIds(homeModel(INDEX, storeWith({last: {slug: 'from-one-call-to-a-loop', step: 4}}), 'all')), ['02']);
  assert.deepEqual(openIds(homeModel(INDEX, storeWith({}), 'all')), ['02']);              // no progress: Start is 02.2
  assert.deepEqual(openIds(homeModel(INDEX, storeWith({passed: {'02.2': 'x'}}), 'all')), ['02']);
  assert.deepEqual(openIds(homeModel(INDEX, storeWith({last: {slug: 'nope', step: 1}}), 'core')), ['02']);
  assert.deepEqual(openIds(homeModel({parts: []}, storeWith({}), 'all')), []);
  // A module with no lesson written and no progress stays folded.
  const m = homeModel(INDEX, storeWith({}), 'all');
  assert.equal(m.parts[0].modules[0].open, false);
});

test('the open bay follows the resume lesson, not the first written one', () => {
  const lesson = (id, slug) => ({id, title: id, tier: 'core', available: Boolean(slug), slug: slug || null});
  const index = {parts: [{n: 1, title: 'P', modules: [
    {id: 'A', title: 'A', lessons: [lesson('A.1', 'a-one'), lesson('A.2')]},
    {id: 'B', title: 'B', lessons: [lesson('B.1'), lesson('B.2', 'b-two')]},
    {id: 'C', title: 'C', lessons: [lesson('C.1')]},
  ]}]};
  const openIds = (m) => m.parts[0].modules.filter((mod) => mod.open).map((mod) => mod.id);
  assert.deepEqual(openIds(homeModel(index, storeWith({}), 'all')), ['A']);
  assert.deepEqual(openIds(homeModel(index, storeWith({last: {slug: 'b-two', step: 2}}), 'all')), ['B']);
  assert.deepEqual(openIds(homeModel(index, storeWith({last: {slug: 'b-two', step: 2}, passed: {'A.1': 'x'}}), 'all')), ['B']);
});

test('a folded list module counts only the lessons the tier filter shows', () => {
  const mod = (m, id) => m.parts.flatMap((p) => p.modules).find((x) => x.id === id);
  assert.deepEqual(shownCounts(mod(homeModel(INDEX, storeWith({}), 'all'), '02')), {lessons: 6, written: 1});
  assert.deepEqual(shownCounts(mod(homeModel(INDEX, storeWith({}), 'core'), '01')), {lessons: 4, written: 0});
  assert.deepEqual(shownCounts(mod(homeModel(INDEX, storeWith({}), 'specialist'), '02')), {lessons: 0, written: 0});
});
