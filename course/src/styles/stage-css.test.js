// Guards the colour roles in stage.css. Every mark reads its colour from --k, and only the
// .k-<role> rules may set it: any other rule that sets --k (a default on .seq-row, .win-block
// and so on) sits at the same or a higher specificity and can silently turn every role to one
// colour. Checking "only the role rules set --k" is stricter than a specificity analysis and
// needs no CSS parser beyond splitting rules.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const CSS = readFileSync(new URL('./stage.css', import.meta.url), 'utf8');

const ROLES = {
  '.k-user': 'var(--k-user)',
  '.k-model': 'var(--k-model)',
  '.k-tool-call': 'var(--k-toolcall)',
  '.k-tool-result': 'var(--k-toolresult)',
  '.k-system': 'var(--k-system)',
  '.k-error': 'var(--k-error)',
  '.k-transport': 'var(--ink)',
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

test('only the .k-<role> rules set --k', () => {
  const setters = rules(CSS).filter(r => setsK(r.body) !== null).map(r => r.selector);
  assert.deepEqual(setters.filter(s => !Object.hasOwn(ROLES, s)), []);
});

test('each role sets --k to its own token, and transport stays ink', () => {
  const found = {};
  for (const r of rules(CSS)) if (Object.hasOwn(ROLES, r.selector)) found[r.selector] = setsK(r.body);
  assert.deepEqual(found, ROLES);
});
