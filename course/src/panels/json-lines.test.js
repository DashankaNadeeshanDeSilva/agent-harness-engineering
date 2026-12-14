import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsonLines } from './json-lines.js';

test('jsonLines', () => {
  const lines = jsonLines({stop: 'tool_call', tool_calls: [{name: 'read_file'}]}, {stop: 'Why the model stopped.', 'tool_calls[0].name': 'Which tool.'});
  assert.deepEqual(lines.map(l => [l.depth, l.text, l.path, l.note]), [
    [0, '{', '', null], [1, '"stop": "tool_call",', 'stop', 'Why the model stopped.'],
    [1, '"tool_calls": [', 'tool_calls', null], [2, '{', 'tool_calls[0]', null],
    [3, '"name": "read_file"', 'tool_calls[0].name', 'Which tool.'], [2, '}', 'tool_calls[0]', null], [1, ']', 'tool_calls', null], [0, '}', '', null]]);
});

test('long strings are cut', () => {
  const [, line] = jsonLines({ output: 'x'.repeat(500) });
  assert.ok(line.text.endsWith('…"'), line.text);
  assert.equal(line.text, `"output": "${'x'.repeat(160)}…"`);
  assert.match(line.note, /500 characters/);
});

test('a cut string keeps its field note and adds the full length', () => {
  const [, line] = jsonLines({ output: 'y'.repeat(161) }, { output: 'What the tool returned.' });
  assert.match(line.note, /^What the tool returned\. /);
  assert.match(line.note, /161 characters/);
});

test('a string of exactly 160 characters is not cut', () => {
  const [, line] = jsonLines({ text: 'z'.repeat(160) }, { text: 'The words.' });
  assert.equal(line.text, `"text": "${'z'.repeat(160)}"`);
  assert.equal(line.note, 'The words.');
});

test('the cut counts characters, not UTF-16 units', () => {
  const [, line] = jsonLines({ text: '😀'.repeat(200) });
  assert.equal(line.text, `"text": "${'😀'.repeat(160)}…"`);
  assert.match(line.note, /200 characters/);
});

test('values are written as JSON: escapes, numbers, booleans, null, empty containers', () => {
  const lines = jsonLines({ a: 'say "hi"\n', n: 1200, ok: false, rule: null, calls: [], args: {} });
  assert.deepEqual(lines.map(l => l.text), [
    '{', '"a": "say \\"hi\\"\\n",', '"n": 1200,', '"ok": false,', '"rule": null,', '"calls": [],', '"args": {}', '}']);
  assert.deepEqual(JSON.parse(lines.map(l => l.text).join('\n')), { a: 'say "hi"\n', n: 1200, ok: false, rule: null, calls: [], args: {} });
});

test('nested values join back into the same JSON when nothing is cut', () => {
  const value = { tool_calls: [{ id: 'c1', name: 'read_file', args: { path: 'a.py' } }, { id: 'c2', name: 'ls', args: {} }], k: [1, [2, 3]] };
  const lines = jsonLines(value);
  assert.deepEqual(JSON.parse(lines.map(l => l.text).join('\n')), value);
  assert.deepEqual(lines.find(l => l.path === 'tool_calls[1].args'), { depth: 3, text: '"args": {}', path: 'tool_calls[1].args', note: null });
  assert.deepEqual(lines.filter(l => l.path === 'k[1][0]').map(l => [l.depth, l.text]), [[3, '2,']]);
});

test('a bare value at the top is one line', () => {
  assert.deepEqual(jsonLines('hi'), [{ depth: 0, text: '"hi"', path: '', note: null }]);
});

test('notes are looked up only by exact path', () => {
  const lines = jsonLines({ a: { b: 1 } }, { b: 'Not this one.', 'a.b': 'This one.' });
  assert.deepEqual(lines.map(l => l.note), [null, null, 'This one.', null, null]);
});
