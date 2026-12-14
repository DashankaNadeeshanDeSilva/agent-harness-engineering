import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RENDERERS, stepFromKey, keyCommand, shouldAnimate } from './stage.js';
import { createSequence } from '../renderers/sequence.js';

test('stepFromKey', () => {
  assert.deepEqual(['1', '9', '0', 'a'].map(k => stepFromKey(k, 9)), [0, 8, null, null]);
  assert.equal(stepFromKey('9', 5), null);
});

test('stepFromKey takes one digit only', () => {
  assert.deepEqual(['12', '', ' ', '5'].map(k => stepFromKey(k, 9)), [null, null, null, 4]);
});

test('the registry holds the sequence renderer', () => {
  assert.equal(RENDERERS.sequence, createSequence);
});

const BUTTON = { tagName: 'BUTTON' };
const BODY = { tagName: 'BODY' };

function key(k, extra = {}) {
  return keyCommand({ key: k, target: BODY, ...extra }, 9);
}

test('keys map to player commands', () => {
  assert.deepEqual(key('ArrowRight'), { type: 'next' });
  assert.deepEqual(key('ArrowLeft'), { type: 'back' });
  assert.deepEqual(key(' '), { type: 'toggle' });
  assert.deepEqual(key('r'), { type: 'replay' });
  assert.deepEqual(key('3'), { type: 'goto', index: 2 });
  assert.equal(key('x'), null);
  assert.equal(key('0'), null);
});

test('no keys inside a form field', () => {
  for (const target of [{ tagName: 'INPUT' }, { tagName: 'SELECT' }, { tagName: 'TEXTAREA' }, { tagName: 'DIV', isContentEditable: true }]) {
    assert.equal(keyCommand({ key: 'ArrowRight', target }, 9), null);
  }
});

test('no keys with a modifier, so browser shortcuts keep working', () => {
  assert.equal(key('r', { metaKey: true }), null);
  assert.equal(key('ArrowLeft', { altKey: true }), null);
  assert.equal(key('ArrowRight', { ctrlKey: true }), null);
});

test('no keys with Shift held: Shift+Space scrolls up and Shift+Arrow selects text', () => {
  assert.equal(key(' ', { shiftKey: true }), null);
  assert.equal(key('ArrowRight', { shiftKey: true }), null);
  assert.equal(key('ArrowLeft', { shiftKey: true }), null);
  assert.equal(key('R', { shiftKey: true }), null);
});

// Fake elements. Only the owner itself carries data-own-keys; a row inside it does not,
// though its closest('[data-own-keys]') finds the owner.
const OWNER = { tagName: 'DIV', hasAttribute: (n) => n === 'data-own-keys', closest: (sel) => (sel === '[data-own-keys]' ? OWNER : null) };
function insideOwner(tagName) {
  return { tagName, hasAttribute: () => false, closest: (sel) => (sel === '[data-own-keys]' ? OWNER : null) };
}
const OUTSIDE = { tagName: 'DIV', hasAttribute: () => false, closest: () => null };

test('keys on the focused element that carries data-own-keys are left to the browser', () => {
  for (const k of ['ArrowLeft', 'ArrowRight', ' ', 'r', '3']) {
    assert.equal(keyCommand({ key: k, target: OWNER }, 9), null, k);
  }
  assert.equal(keyCommand({ key: ' ', repeat: true, target: OWNER }, 9), null);
});

test('a target merely inside a data-own-keys element gets the stage commands', () => {
  const row = insideOwner('BUTTON');
  assert.deepEqual(keyCommand({ key: 'ArrowRight', target: row }, 9), { type: 'next' });
  assert.deepEqual(keyCommand({ key: 'ArrowLeft', target: row }, 9), { type: 'back' });
  assert.deepEqual(keyCommand({ key: 'r', target: row }, 9), { type: 'replay' });
  assert.deepEqual(keyCommand({ key: '3', target: row }, 9), { type: 'goto', index: 2 });
  assert.equal(keyCommand({ key: ' ', target: row }, 9), null);   // the button's own Space, as before
  assert.deepEqual(keyCommand({ key: ' ', target: insideOwner('SPAN') }, 9), { type: 'toggle' });
});

test('keys outside any data-own-keys element behave as before', () => {
  assert.deepEqual(keyCommand({ key: 'ArrowRight', target: OUTSIDE }, 9), { type: 'next' });
  assert.deepEqual(keyCommand({ key: 'ArrowLeft', target: OUTSIDE }, 9), { type: 'back' });
  assert.deepEqual(keyCommand({ key: ' ', target: OUTSIDE }, 9), { type: 'toggle' });
  assert.deepEqual(keyCommand({ key: 'r', target: OUTSIDE }, 9), { type: 'replay' });
  assert.deepEqual(keyCommand({ key: '3', target: OUTSIDE }, 9), { type: 'goto', index: 2 });
  assert.deepEqual(keyCommand({ key: 'ArrowRight', target: { nodeType: 3 } }, 9), { type: 'next' });   // no hasAttribute
});

test('Space on a focused button is left to the button, so it is pressed once', () => {
  assert.equal(keyCommand({ key: ' ', target: BUTTON }, 9), null);
  assert.deepEqual(keyCommand({ key: 'ArrowRight', target: BUTTON }, 9), { type: 'next' });
});

test('a held key repeats Next and Back but not play or replay', () => {
  assert.deepEqual(key('ArrowRight', { repeat: true }), { type: 'next' });
  assert.equal(key('r', { repeat: true }), null);
});

test('held Space toggles once: its repeats are still taken, so the page does not scroll, but do nothing', () => {
  assert.deepEqual(key(' '), { type: 'toggle' });
  assert.deepEqual(key(' ', { repeat: true }), { type: 'hold' });
  assert.equal(keyCommand({ key: ' ', repeat: true, target: BUTTON }, 9), null);
});

test('animate only a learner move forward by exactly one step, or a replay, never with reduced motion', () => {
  assert.equal(shouldAnimate(2, 3, { learner: true }), true);
  assert.equal(shouldAnimate(2, 4, { learner: true }), false);
  assert.equal(shouldAnimate(3, 2, { learner: true }), false);
  assert.equal(shouldAnimate(2, 3, { learner: false }), false);
  assert.equal(shouldAnimate(2, 2, { replay: true }), true);
  assert.equal(shouldAnimate(2, 3, { learner: true, reduced: true }), false);
  assert.equal(shouldAnimate(2, 2, { replay: true, reduced: true }), false);
});

