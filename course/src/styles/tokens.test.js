import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const REQUIRED = [
  '--bg', '--surface', '--soft', '--rule', '--ink', '--muted', '--accent',
  '--k-user', '--k-model', '--k-toolcall', '--k-toolresult', '--k-system', '--k-error',
  '--tier-core', '--tier-depth', '--tier-specialist',
  '--role-problem', '--role-technique', '--role-solution', '--role-tradeoff', '--role-insight',
  '--font-display', '--font-text', '--font-mono',
];
const ROLES = ['--k-user', '--k-model', '--k-toolcall', '--k-toolresult', '--k-system', '--k-error'];

// The body of the first rule whose selector (the text before "{") matches `selector`,
// starting the search at `from`. Bodies of these rules hold declarations only.
function body(css, selector, from = 0) {
  const re = new RegExp(selector.source + '\\s*\\{', 'g');
  re.lastIndex = from;
  const m = re.exec(css);
  if (!m) return null;
  const start = m.index + m[0].length;
  return css.slice(start, css.indexOf('}', start));
}

function decls(text) {
  const out = {};
  if (text === null) return out;
  for (const m of text.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

// Three blocks: bare :root (light), :root:not([data-theme="light"]) inside the dark media
// query, and :root[data-theme="dark"].
function parseTokens(raw) {
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');
  const media = css.search(/@media\s*\(prefers-color-scheme:\s*dark\)/);
  assert.ok(media >= 0, 'dark media query');
  return {
    light: decls(body(css, /(?:^|\})\s*:root/)),
    darkMedia: decls(body(css, /:root:not\(\[data-theme="light"\]\)/, media)),
    darkAttr: decls(body(css, /:root\[data-theme="dark"\]/)),
  };
}

function channel(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  assert.match(hex, /^#[0-9a-f]{6}$/i, `six-digit hex: ${hex}`);
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

function ratio(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const t = parseTokens(readFileSync(new URL('./tokens.css', import.meta.url), 'utf8'));

test('every token is defined in light, dark media and dark attribute blocks', () => {
  for (const name of REQUIRED) {
    assert.ok(t.light[name], name);
    assert.ok(t.darkAttr[name], name);
    assert.equal(t.darkMedia[name], t.darkAttr[name], name);
  }
});

test('the dark blocks define the same tokens as each other', () => {
  assert.deepEqual(t.darkMedia, t.darkAttr);
});

test('contrast', () => {
  for (const theme of ['light', 'darkAttr']) {
    assert.ok(ratio(t[theme]['--ink'], t[theme]['--bg']) >= 7, `${theme} ink`);
    assert.ok(ratio(t[theme]['--muted'], t[theme]['--bg']) >= 4.5, `${theme} muted`);
    for (const k of ROLES) assert.ok(ratio(t[theme][k], t[theme]['--surface']) >= 3, `${theme} ${k}`);
  }
});

test('the six role colours are distinct', () => {
  for (const theme of ['light', 'darkAttr']) {
    const values = ROLES.map((k) => t[theme][k].toLowerCase());
    assert.equal(new Set(values).size, ROLES.length, theme);
  }
});
