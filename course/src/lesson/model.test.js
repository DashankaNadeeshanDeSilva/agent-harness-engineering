import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStore } from '../core/store.js';
import { prereqStatus, pager, hotLines, lessonPlace, codeTokens, lineRanges, hotStatus, linkText, sectionList, stickyTop } from './model.js';
import { pinStage } from './lesson.js';

// The real course index and lesson bundle, written by `make build`.
const INDEX = JSON.parse(readFileSync(new URL('../../dist/data/index.json', import.meta.url), 'utf8'));
const BUNDLE_02_2 = JSON.parse(readFileSync(new URL('../../dist/data/lessons/02-2.json', import.meta.url), 'utf8'));

function storeWith(fields) {
  const text = JSON.stringify({ v: 1, passed: {}, checks: {}, last: null, prefs: {}, ...fields });
  return createStore({ getItem: () => text, setItem() {} });
}

// A small index: one part, two modules, lessons a mix of written and not, core and depth.
function lesson(id, tier, available) {
  return { id, title: `Lesson ${id}`, tier, available, slug: available ? `l-${id.replace('.', '-')}` : null };
}
const SMALL = {
  parts: [{ n: 1, title: 'Part one', modules: [
    { id: '01', title: 'Module one', lessons: [lesson('01.1', 'core', true), lesson('01.2', 'core', false), lesson('01.3', 'depth', true)] },
    { id: '02', title: 'Module two', lessons: [lesson('02.1', 'depth', false), lesson('02.2', 'depth', true), lesson('02.3', 'core', true)] },
  ] }],
};

test('prereqStatus', () => assert.deepEqual(prereqStatus(BUNDLE_02_2, INDEX, storeWith({})), [{id: '01.3', title: 'Tool calls on the wire', available: false, passed: false, slug: null}]));
test('pager skips lessons that are not written', () => assert.deepEqual(pager(BUNDLE_02_2, INDEX), {prev: null, next: null, nextCore: null}));
test('hotLines', () => assert.deepEqual([...hotLines({code: {loop: [[2, 4], [7, 7]]}}, 'loop')], [2, 3, 4, 7]));
test('hotLines for a block the step does not mention', () => assert.equal(hotLines({code: {}}, 'loop').size, 0));

test('hotStatus', () => {
  assert.equal(hotStatus({index: 3, name: 'The harness runs the tool', code: {loop: [[23, 28]]}}, 'loop'),
    'Step 4, The harness runs the tool: lines 23 to 28.');
  assert.equal(hotStatus({index: 0, name: 'You ask', code: {loop: [[5, 5]], tool: [[3, 4], [6, 6]]}}, 'tool'),
    'Step 1, You ask: lines 3 to 4, 6.');
  assert.equal(hotStatus({index: 0, name: 'You ask', code: {}}, 'loop'), 'Step 1, You ask: no lines in this region.');
});
test('hotStatus names one line in the singular, and reads a missing snapshot as no step', () => {
  assert.equal(hotStatus({index: 1, name: 'Sent', code: {loop: [[5, 5]]}}, 'loop'), 'Step 2, Sent: line 5.');
  assert.equal(hotStatus(null, 'loop'), '');
});
test('linkText', () => assert.equal(linkText('https://www.example.com/docs/a/'), 'example.com/docs/a'));
test('linkText keeps a bare host and leaves text that is not a URL alone', () => {
  assert.equal(linkText('https://example.org/'), 'example.org');
  assert.equal(linkText('not a url'), 'not a url');
});
test('sectionList for 02.2', () => assert.deepEqual(sectionList(BUNDLE_02_2).map(s => s[0]),
  ['problem', 'watch', 'hood', 'try', 'production', 'frameworks', 'check', 'build', 'sources']));
test('sectionList leaves out sections the bundle lacks, and Sources when there are none', () => {
  assert.deepEqual(sectionList({sections: {problem: 'x', check: 'y'}, sources: []}),
    [['problem', 'The problem'], ['check', 'Check']]);
  assert.deepEqual(sectionList({}), []);
});

test('stickyTop keeps the pinned stage under the index, or raises it so its foot stays on screen', () => {
  assert.equal(stickyTop(860, 773), 46);
  assert.equal(stickyTop(860, 806), 46);
  assert.equal(stickyTop(860, 807), 45);
  assert.equal(stickyTop(860, 946), -94);
  assert.equal(stickyTop(0, 0), 46);
  assert.equal(stickyTop(NaN, 800), 46);
});

test('pinStage measures the [data-stage] element itself, not whatever comes first in the column', () => {
  const props = {};
  const col = {
    firstElementChild: { offsetHeight: 100 },
    querySelector: (sel) => (sel === '[data-stage]' ? { offsetHeight: 946 } : null),
    style: { setProperty: (k, v) => { props[k] = v; } },
  };
  pinStage(col, 860);
  assert.deepEqual(props, { '--pin-top': '-94px' });
  const empty = { querySelector: () => null, style: { setProperty: () => assert.fail('no stage, no pin') } };
  pinStage(empty, 860);
});

test('prereqStatus marks a written prerequisite and whether it is passed', () => {
  const b = { id: '02.2', prerequisites: ['01.1', '01.3', '09.9'] };
  assert.deepEqual(prereqStatus(b, SMALL, storeWith({ passed: { '01.1': 'x' } })), [
    { id: '01.1', title: 'Lesson 01.1', available: true, passed: true, slug: 'l-01-1' },
    { id: '01.3', title: 'Lesson 01.3', available: true, passed: false, slug: 'l-01-3' },
    { id: '09.9', title: null, available: false, passed: false, slug: null },
  ]);
});

test('pager crosses modules, skips unwritten lessons, and finds the next core lesson', () => {
  const p = pager({ id: '01.3' }, SMALL);
  assert.equal(p.prev.id, '01.1');
  assert.equal(p.next.id, '02.2');
  assert.equal(p.nextCore.id, '02.3');
  assert.deepEqual(pager({ id: '01.1' }, SMALL).prev, null);
  assert.deepEqual(pager({ id: '02.3' }, SMALL), { prev: SMALL.parts[0].modules[1].lessons[1], next: null, nextCore: null });
});

test('hotLines ignores malformed ranges and a missing snapshot', () => {
  assert.equal(hotLines(null, 'loop').size, 0);
  assert.deepEqual([...hotLines({ code: { loop: [[3, 1], 'x', [5, 5]] } }, 'loop')], [5]);
});

test('lessonPlace gives part, module and the position in the module', () => {
  assert.deepEqual(lessonPlace(BUNDLE_02_2, INDEX), {
    part: { n: 1, title: 'Foundations' },
    module: { id: '02', title: INDEX.parts[0].modules[1].title },
    n: 2,
    of: INDEX.parts[0].modules[1].lessons.length,
  });
  assert.equal(lessonPlace({ id: '99.9' }, INDEX), null);
});

test('codeTokens reads Pygments spans as text and class, unescaping entities', () => {
  assert.deepEqual(codeTokens(['<span class="k">if</span> a &lt; b &amp;&amp; <span class="s2">&quot;x&#39;&quot;</span>']), [[
    { cls: 'k', text: 'if' }, { cls: '', text: ' a < b && ' }, { cls: 's2', text: '"x\'"' },
  ]]);
});

test('codeTokens carries a token that spans lines and treats other markup as text', () => {
  assert.deepEqual(codeTokens(['<span class="sd">"""one', 'two"""</span>']), [
    [{ cls: 'sd', text: '"""one' }], [{ cls: 'sd', text: 'two"""' }],
  ]);
  assert.deepEqual(codeTokens(['<img src=x onerror=1>']), [[{ cls: '', text: '<img src=x onerror=1>' }]]);
  assert.deepEqual(codeTokens(['']), [[]]);
});

test('codeTokens reads every line of the real bundle back to its plain text', () => {
  for (const block of Object.values(BUNDLE_02_2.code)) {
    const lines = codeTokens(block.lines).map((parts) => parts.map((p) => p.text).join(''));
    assert.equal(lines.length, block.lines.length);
    assert.ok(lines.every((l) => !l.includes('<span')));
  }
  const loop = codeTokens(BUNDLE_02_2.code.loop.lines).map((parts) => parts.map((p) => p.text).join(''));
  assert.ok(loop.some((l) => l.includes('provider.complete(')));
});

test('lineRanges writes a set of lines as ranges, in words', () => {
  assert.equal(lineRanges(new Set([2, 3, 4, 7])), '2 to 4, 7');
  assert.equal(lineRanges(new Set([2, 3, 4, 7, 9, 10])), '2 to 4, 7, 9 to 10');
  assert.equal(lineRanges(new Set()), '');
});

// ---- the listing is printed in the board's own tokens (code.css sets no colour of its own) ----

test('code.css uses only the shared colour tokens', () => {
  const css = readFileSync(new URL('../styles/code.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|light-dark\(|:root/i);
  const used = new Set([...css.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]));
  for (const name of used) assert.match(name, /^--(page|stock|stock-edge|stock-back|ink|muted|line|mark|rail-deep|shadow|font-mono|wdth-chrome|k-error)$/, name);
});
