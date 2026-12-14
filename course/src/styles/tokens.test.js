// Guards the Strip Board tokens in tokens.css: one :root block whose colours are each
// light-dark() of two six-digit hex colours (so contrast can be computed for both schemes),
// the scheme taken from the host, and every custom property a style file reads declared.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const DIR = new URL('./', import.meta.url);
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const RAW = readFileSync(new URL('tokens.css', DIR), 'utf8');
const CSS = strip(RAW);

const SURFACES = ['--page', '--board', '--rail', '--rail-deep', '--stock', '--stock-back', '--stock-edge',
  '--ink', '--muted', '--line', '--slot', '--slot-ink', '--slot-sub', '--mark', '--lamp-on'];
const KINDS = ['--k-user', '--k-model', '--k-toolcall', '--k-toolresult', '--k-system', '--k-error'];
const TIERS = ['--tier-core', '--tier-depth', '--tier-specialist'];
const ROLES = ['--role-problem', '--role-technique', '--role-solution', '--role-tradeoff', '--role-insight'];
const COLOURS = [...SURFACES, ...KINDS, ...KINDS.map((k) => k + '-ink'), ...TIERS, ...ROLES];
const LEGACY = ['--bg', '--surface', '--soft', '--rule', '--accent', '--accent-ink', '--face', '--face-ink',
  '--face-muted', '--face-rule', '--face-core', '--face-depth', '--face-spec'];
// Custom properties that only JavaScript sets, in an element's style attribute.
const SET_FROM_JS = ['--n', '--rows', '--d'];

// [{selector, body}] for every rule, nested ones (inside @media) included.
function rules(css) {
  const out = [];
  for (const chunk of strip(css).split('}')) {
    const open = chunk.lastIndexOf('{');
    if (open === -1) continue;
    const head = chunk.slice(0, open);
    out.push({ selector: head.slice(head.lastIndexOf('{') + 1).trim(), body: chunk.slice(open + 1) });
  }
  return out;
}

function decls(body) {
  const out = {};
  for (const m of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

const ROOTS = rules(CSS).filter((r) => r.selector === ':root');
const MAIN = ROOTS.find((r) => /color-scheme\s*:\s*light dark\s*;/.test(r.body));
const TOKENS = MAIN ? decls(MAIN.body) : {};

const LD = /^light-dark\(\s*(#[0-9a-fA-F]{6})\s*,\s*(#[0-9a-fA-F]{6})\s*\)$/;

// {light: {name: hex}, dark: {name: hex}} from the main :root block.
function parseTokens(tokens) {
  const T = { light: {}, dark: {} };
  for (const [name, value] of Object.entries(tokens)) {
    const m = LD.exec(value);
    if (m) [T.light[name], T.dark[name]] = [m[1].toLowerCase(), m[2].toLowerCase()];
  }
  return T;
}
const T = parseTokens(TOKENS);

function channel(c) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}
function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
function luminance(hex) {
  const [r, g, b] = rgb(hex).map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  assert.ok(a && b, `colour missing: ${a} ${b}`);
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('one :root block sets color-scheme: light dark and holds every token', () => {
  assert.ok(MAIN, ':root { color-scheme: light dark; … }');
  for (const name of [...COLOURS, '--shadow', '--font-display', '--font-text', '--font-mono', '--ease',
    '--wdth-prose', '--wdth-chrome', '--wdth-tight']) assert.ok(TOKENS[name], name);
  assert.equal(TOKENS['--ease'], 'cubic-bezier(0.16, 1, 0.3, 1)');
  assert.equal(TOKENS['--wdth-prose'], '100');
  assert.equal(TOKENS['--wdth-chrome'], '87.5');
  assert.equal(TOKENS['--wdth-tight'], '80');
  assert.match(TOKENS['--font-display'], /^"Barlow Condensed",/);
  assert.match(TOKENS['--font-text'], /^"Instrument Sans",/);
  assert.match(TOKENS['--font-mono'], /^"Red Hat Mono",/);
});

test('every colour token is light-dark() of two six-digit hex colours', () => {
  for (const name of COLOURS) assert.match(TOKENS[name] || '', LD, name);
  // Any other colour in the block is light-dark() too; --shadow alone may use rgba().
  for (const [name, value] of Object.entries(TOKENS)) {
    if (/#|rgb|hsl|oklch|light-dark/.test(value) && name !== '--shadow') assert.match(value, LD, name);
  }
  assert.match(TOKENS['--shadow'], /^light-dark\(/);
});

test('contrast in both schemes', () => {
  for (const s of ['light', 'dark']) {
    assert.ok(ratio(T[s]['--ink'], T[s]['--page']) >= 7, `${s} ink on page`);
    assert.ok(ratio(T[s]['--ink'], T[s]['--stock']) >= 7, `${s} ink on stock`);
    for (const bg of ['--page', '--stock']) assert.ok(ratio(T[s]['--muted'], T[s][bg]) >= 4.5, `${s} muted on ${bg}`);
    assert.ok(ratio(T[s]['--slot-ink'], T[s]['--slot']) >= 7, `${s} slot-ink`);
    assert.ok(ratio(T[s]['--slot-sub'], T[s]['--slot']) >= 4.5, `${s} slot-sub`);
    for (const k of KINDS) {
      assert.ok(ratio(T[s][k], T[s]['--stock']) >= 3, `${s} ${k} on stock`);
      assert.ok(ratio(T[s][k + '-ink'], T[s][k]) >= 4.5, `${s} ${k}-ink`);
    }
    // Role names are text on the page; tier marks are shapes on the page.
    for (const r of ROLES) assert.ok(ratio(T[s][r], T[s]['--page']) >= 4.5, `${s} ${r}`);
    for (const t of TIERS) assert.ok(ratio(T[s][t], T[s]['--page']) >= 3, `${s} ${t}`);
  }
});

test('the six kinds are distinct in each scheme', () => {
  for (const s of ['light', 'dark']) {
    const hexes = KINDS.map((k) => T[s][k]);
    for (let i = 0; i < hexes.length; i++) {
      for (let j = i + 1; j < hexes.length; j++) {
        const [a, b] = [rgb(hexes[i]), rgb(hexes[j])];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        assert.ok(d >= 48, `${s} ${KINDS[i]} and ${KINDS[j]} are too close (${d.toFixed(0)})`);
      }
    }
  }
});

test('the scheme follows the host', () => {
  const all = rules(CSS);
  for (const theme of ['light', 'dark']) {
    const rs = all.filter((r) => r.selector === `:root[data-theme="${theme}"]`);
    assert.equal(rs.length, 1, theme);
    const body = rs[0].body.trim().replace(/;\s*$/, '');
    assert.equal(body.replace(/\s+/g, ' '), `color-scheme: ${theme}`, `${theme} sets only color-scheme`);
  }
  for (const file of readdirSync(DIR).filter((f) => f.endsWith('.css'))) {
    assert.doesNotMatch(readFileSync(new URL(file, DIR), 'utf8'), /prefers-color-scheme/, file);
  }
});

test('[data-kind] rules set the band colour and its ink', () => {
  const want = {
    user: ['var(--k-user)', 'var(--k-user-ink)'],
    model: ['var(--k-model)', 'var(--k-model-ink)'],
    'tool-call': ['var(--k-toolcall)', 'var(--k-toolcall-ink)'],
    'tool-result': ['var(--k-toolresult)', 'var(--k-toolresult-ink)'],
    system: ['var(--k-system)', 'var(--k-system-ink)'],
    error: ['var(--k-error)', 'var(--k-error-ink)'],
    transport: ['var(--ink)', 'var(--page)'],
  };
  const all = rules(CSS);
  for (const [kind, [k, ink]] of Object.entries(want)) {
    const r = all.find((x) => x.selector === `[data-kind="${kind}"]`);
    assert.ok(r, kind);
    assert.deepEqual(decls(r.body), { '--k': k, '--k-ink': ink }, kind);
  }
});

test('the legacy aliases sit in their own marked :root block and point at new tokens', () => {
  const at = RAW.indexOf('/* legacy aliases: removed in Task 17 */');
  assert.ok(at >= 0, 'marker comment');
  const tail = strip(RAW.slice(at));
  const block = rules(tail).find((r) => r.selector === ':root');
  assert.ok(block, 'alias :root block after the marker');
  const aliases = decls(block.body);
  for (const name of LEGACY) {
    const m = /^var\((--[a-z0-9-]+)\)$/.exec(aliases[name] || '');
    assert.ok(m, `${name} is var(--new)`);
    assert.ok(TOKENS[m[1]], `${name} points at ${m[1]}, a token`);
  }
  assert.deepEqual(Object.keys(aliases).sort(), [...LEGACY].sort(), 'only legacy names in the alias block');
});

test('base type: prose, selection, caret, focus ring and key caps', () => {
  const all = rules(CSS);
  const get = (sel) => decls2(all.find((r) => r.selector === sel)?.body ?? '');
  const body = get('body');
  assert.match(body.font || '', /^400 17\.5px\/29px var\(--font-text\)$/);
  assert.equal(body['font-variation-settings'], "'wdth' var(--wdth-prose)");
  assert.equal(body['caret-color'], 'var(--ink)');
  assert.equal(body['accent-color'], 'var(--ink)');
  assert.ok(get('::selection').background, '::selection');
  assert.deepEqual([get(':focus-visible').outline, get(':focus-visible')['outline-offset']], ['2px solid var(--ink)', '2px']);
  assert.match(get('kbd').font || '', /^500 12px\/1 var\(--font-mono\)$/);
});

// Every declaration, not only custom properties.
function decls2(body) {
  const out = {};
  for (const m of body.matchAll(/([a-z-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

test('every var(--x) used in a style file is declared somewhere', () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.css'));
  const declared = new Set(SET_FROM_JS);
  const used = [];
  for (const f of files) {
    const css = strip(readFileSync(new URL(f, DIR), 'utf8'));
    for (const m of css.matchAll(/(?:^|[;{\s])(--[a-z0-9-]+)\s*:/g)) declared.add(m[1]);
    for (const m of css.matchAll(/var\(\s*(--[a-z0-9-]+)/g)) used.push([f, m[1]]);
  }
  const missing = used.filter(([, name]) => !declared.has(name)).map(([f, n]) => `${f} ${n}`);
  assert.deepEqual([...new Set(missing)], []);
});
