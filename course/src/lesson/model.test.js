import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStore } from '../core/store.js';
import { prereqStatus, pager, hotLines, lessonPlace, codeTokens, lineRanges } from './model.js';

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

test('lineRanges writes a set of lines as ranges', () => {
  assert.equal(lineRanges(new Set([2, 3, 4, 7, 9, 10])), '2–4, 7, 9–10');
  assert.equal(lineRanges(new Set()), '');
});

// ---- code token colours (code.css): defined in all three theme blocks, readable on the code ground ----

function themeBlock(css, re, from = 0) {
  const m = re.exec(css.slice(from));
  if (!m) return {};
  const start = from + m.index + m[0].length;
  const out = {};
  for (const d of css.slice(start, css.indexOf('}', start)).matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out[d[1]] = d[2].trim();
  return out;
}

function luminance(hex) {
  assert.match(hex, /^#[0-9a-f]{6}$/i, `six-digit hex: ${hex}`);
  const n = parseInt(hex.slice(1), 16);
  const ch = (c) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch(n >> 16) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}

function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const CODE_TOKENS = ['--code-bg', '--code-ink', '--code-kw', '--code-str', '--code-num', '--code-com', '--code-fn', '--code-bi', '--code-op', '--code-hot'];

test('code token colours are set in light, dark media and dark attribute blocks, with readable contrast', () => {
  const css = readFileSync(new URL('../styles/code.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const media = css.search(/@media\s*\(prefers-color-scheme:\s*dark\)/);
  assert.ok(media >= 0, 'dark media query');
  const themes = {
    light: themeBlock(css, /(?:^|\})\s*:root\s*\{/),
    darkMedia: themeBlock(css, /:root:not\(\[data-theme="light"\]\)\s*\{/, media),
    darkAttr: themeBlock(css, /:root\[data-theme="dark"\]\s*\{/),
  };
  for (const name of CODE_TOKENS) {
    assert.ok(themes.light[name], `light ${name}`);
    assert.ok(themes.darkAttr[name], `dark ${name}`);
    assert.equal(themes.darkMedia[name], themes.darkAttr[name], name);
  }
  for (const theme of ['light', 'darkAttr']) {
    const t = themes[theme];
    for (const name of CODE_TOKENS.filter((n) => n !== '--code-bg' && n !== '--code-hot')) {
      assert.ok(contrast(t[name], t['--code-bg']) >= 4.5, `${theme} ${name} on --code-bg`);
      assert.ok(contrast(t[name], t['--code-hot']) >= 4.5, `${theme} ${name} on --code-hot`);
    }
  }
});
