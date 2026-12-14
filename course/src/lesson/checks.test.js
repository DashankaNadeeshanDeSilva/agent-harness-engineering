import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRun } from '../core/run.js';
import { grade, lessonPassed, lessonStatus, predictSteps, explain, passesNow } from './checks.js';

// The real lesson, written by `make build`.
const BUNDLE_02_2 = JSON.parse(readFileSync(new URL('../../dist/data/lessons/02-2.json', import.meta.url), 'utf8'));
const RUN_02_2 = compileRun(BUNDLE_02_2.stage);

const item = {id: 'q', kind: 'choose', multiple: true, options: [{text: 'a', correct: true, why: 'A'}, {text: 'b', correct: false, why: 'B'}, {text: 'c', correct: true, why: 'C'}]};

test('lessonStatus', () => {
  const two = [item, {...item, id: 'q2'}];
  assert.deepEqual([lessonStatus([item], ['q'], true), lessonStatus([item], ['q'], false),
    lessonStatus(two, ['q'], true), lessonStatus(two, ['q'], false), lessonStatus([], [], true)],
    ['done', 'done', 'reopened', 'open', 'open']);
});

test('lessonStatus: done ids for items that no longer exist do not count', () => {
  assert.equal(lessonStatus([item], ['old'], true), 'reopened');
  assert.equal(lessonStatus(undefined, ['q'], true), 'open');
});

test('grade', () => {
  assert.equal(grade(item, [0, 2]).right, true);
  assert.deepEqual(grade(item, [0, 1]), {right: false, feedback: [{index: 0, correct: true, why: 'A'}, {index: 1, correct: false, why: 'B'}, {index: 2, correct: true, why: 'C'}]});
  assert.equal(grade(item, []).right, false);
});

test('grade: a right answer lists the chosen options, in option order, with no duplicates', () => {
  assert.deepEqual(grade(item, [2, 0, 2]), {right: true, feedback: [{index: 0, correct: true, why: 'A'}, {index: 2, correct: true, why: 'C'}]});
});

test('grade: an empty choice lists every missed correct option', () => {
  assert.deepEqual(grade(item, []).feedback, [{index: 0, correct: true, why: 'A'}, {index: 2, correct: true, why: 'C'}]);
});

test('grade: an index that names no option is not counted as chosen', () => {
  assert.equal(grade(item, [0, 2, 7]).right, true);
  assert.equal(grade(item, [-1, 1.5, '0']).right, false);
});

test('grade: a single-answer item', () => {
  const one = {id: 'one', kind: 'choose', multiple: false, options: [{text: 'x', correct: false, why: 'X'}, {text: 'y', correct: true, why: 'Y'}]};
  assert.deepEqual(grade(one, [1]), {right: true, feedback: [{index: 1, correct: true, why: 'Y'}]});
  assert.deepEqual(grade(one, [0]), {right: false, feedback: [{index: 0, correct: false, why: 'X'}, {index: 1, correct: true, why: 'Y'}]});
});

test('lessonPassed', () => assert.deepEqual([lessonPassed([item], ['q']), lessonPassed([item], []), lessonPassed([], [])], [true, false, false]));

test('lessonPassed needs every item, and ignores ids that are not items', () => {
  const two = [item, {...item, id: 'r'}];
  assert.equal(lessonPassed(two, ['q']), false);
  assert.equal(lessonPassed(two, ['q', 'r', 'old']), true);
  assert.equal(lessonPassed(two, ['old']), false);
});

test('predictSteps', () => {
  assert.deepEqual(predictSteps(RUN_02_2, {before: 'run-tool'}), {freezeAt: 3, reveal: 4});
  assert.throws(() => predictSteps(RUN_02_2, {before: 'ask'}), /first step/);
  assert.throws(() => predictSteps(RUN_02_2, {before: 'nope'}), /no step/);
});

test('predictSteps names the item and the step in its errors', () => {
  assert.throws(() => predictSteps(RUN_02_2, {id: 'q', before: 'nope'}), /predict item 'q': no step 'nope'/);
  assert.throws(() => predictSteps(RUN_02_2, {id: 'q'}), /no step/);
  assert.throws(() => predictSteps(RUN_02_2, {id: 'q', before: 'ask'}), /predict item 'q': 'ask' is the first step/);
});

test('explain: a wrong answer names each chosen option and each missed one, in words', () => {
  assert.deepEqual(explain(item, [0, 1]), {
    title: 'Not quite. Change your answer and check again.',
    lines: [
      {index: 0, mark: 'chosen-right', label: 'You chose “a”: right.', why: 'A'},
      {index: 1, mark: 'chosen-wrong', label: 'You chose “b”: not right.', why: 'B'},
      {index: 2, mark: 'missed', label: 'You missed “c”: it is right.', why: 'C'},
    ],
  });
});

test('explain: a right answer', () => {
  assert.deepEqual(explain(item, [0, 2]), {
    title: 'Right.',
    lines: [
      {index: 0, mark: 'chosen-right', label: 'You chose “a”: right.', why: 'A'},
      {index: 2, mark: 'chosen-right', label: 'You chose “c”: right.', why: 'C'},
    ],
  });
});

test('passesNow is true only the first time every item is done', () => {
  assert.equal(passesNow([item], ['q'], false), true);
  assert.equal(passesNow([item], ['q'], true), false);    // already passed: no second markPassed
  assert.equal(passesNow([item], [], false), false);
  assert.equal(passesNow([], [], false), false);
});
