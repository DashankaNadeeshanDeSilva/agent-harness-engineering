// Terms in the prose: the first use of each term becomes a button that leads to its
// definition in the terms box. The page wires the buttons; this only finds and wraps.

import { h } from '../core/dom.js';

const SPECIAL = /[.*+?^${}()|[\]\\]/g;
const SKIP = new Set(['A', 'BUTTON', 'CODE', 'PRE', 'KBD', 'H1', 'H2', 'H3', 'H4']);

// The first whole-word use of `term` in `text` (a plural s allowed, case ignored).
export function firstUse(text, term) {
  if (!text || !term) return null;
  const re = new RegExp(`(?<![\\w])${term.replace(SPECIAL, '\\$&')}s?(?![\\w])`, 'i');
  const m = re.exec(text);
  return m ? { index: m.index, length: m[0].length } : null;
}

function textNodes(node, out) {
  for (const child of [...node.childNodes]) {
    if (child.nodeType === 3) out.push(child);
    else if (child.nodeType === 1 && !SKIP.has(child.tagName)) textNodes(child, out);
  }
  return out;
}

// Wraps the first use of each term (longest first, so "tool call" wins over "tool") in a
// button.term carrying data-term. Returns the terms it marked.
export function markTerms(root, terms) {
  const marked = [];
  const sorted = [...(terms || [])].sort((a, b) => b.term.length - a.term.length);
  for (const { term } of sorted) {
    for (const node of textNodes(root, [])) {
      const at = firstUse(node.data, term);
      if (!at) continue;
      const word = node.splitText(at.index);
      word.splitText(at.length);
      word.replaceWith(h('button', { type: 'button', class: 'term', 'data-term': term }, word.data));
      marked.push(term);
      break;
    }
  }
  return marked;
}
