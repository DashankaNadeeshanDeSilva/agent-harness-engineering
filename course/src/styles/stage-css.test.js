// Guards the colour roles across every style file. A strip's colour comes from --k, and only
// the seven [data-kind="…"] rules in tokens.css may set it: any other rule that sets --k (a
// default on a strip, a ledger row and so on) sits at the same or a higher specificity and can
// silently turn every kind to one colour. "Only these rules set --k" is stricter than a
// specificity analysis and needs no CSS parser beyond splitting rules.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const DIR = new URL('./', import.meta.url);
const FILES = readdirSync(DIR).filter(f => f.endsWith('.css')).sort();

const KINDS = {
  '[data-kind="user"]': 'var(--k-user)',
  '[data-kind="model"]': 'var(--k-model)',
  '[data-kind="tool-call"]': 'var(--k-toolcall)',
  '[data-kind="tool-result"]': 'var(--k-toolresult)',
  '[data-kind="system"]': 'var(--k-system)',
  '[data-kind="error"]': 'var(--k-error)',
  '[data-kind="transport"]': 'var(--ink)',
};

// [{selector, body}] for every rule, nested ones (inside @media or @container) included.
function rules(css) {
  const out = [];
  for (const chunk of css.replace(/\/\*[\s\S]*?\*\//g, '').split('}')) {
    const open = chunk.lastIndexOf('{');
    if (open === -1) continue;
    const head = chunk.slice(0, open);
    const selector = head.slice(head.lastIndexOf('{') + 1).trim();
    out.push({ selector, body: chunk.slice(open + 1) });
  }
  return out;
}

function setsK(body) {
  const m = /(?:^|[;\s])--k\s*:\s*([^;]+)/.exec(body);
  return m ? m[1].trim() : null;
}

test('the style files are read', () => {
  assert.ok(FILES.includes('tokens.css') && FILES.includes('stage.css'), FILES.join());
});

test('across every style file, only the seven [data-kind] rules in tokens.css set --k', () => {
  const setters = [];
  for (const file of FILES) {
    for (const r of rules(readFileSync(new URL(file, DIR), 'utf8'))) {
      if (setsK(r.body) !== null) setters.push(`${file} ${r.selector}`);
    }
  }
  assert.deepEqual(setters.sort(), Object.keys(KINDS).map(s => `tokens.css ${s}`).sort());
});

test('each kind sets --k to its own token, and transport stays ink', () => {
  const found = {};
  for (const r of rules(readFileSync(new URL('tokens.css', DIR), 'utf8'))) {
    if (Object.hasOwn(KINDS, r.selector)) found[r.selector] = setsK(r.body);
  }
  assert.deepEqual(found, KINDS);
});
