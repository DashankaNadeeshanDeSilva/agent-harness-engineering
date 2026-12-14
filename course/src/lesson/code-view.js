// One code block of "Under the hood": the file path and region name above the code, the
// highlighted lines with their numbers, and the lines the current step runs marked with
// data-hot. The code is set as text from the build's tokens, never as markup. The first
// marked line is brought into view by moving the block's own scroll, never the page. The
// scroller is focusable and keeps its own arrow keys: data-own-keys tells the stage's key
// handler to leave keys inside it alone.

import { h, clear } from '../core/dom.js';
import { codeTokens, lineRanges } from './model.js';

const CONTEXT_LINES = 2;   // lines left above the first marked line when the block scrolls

export function createCodeView(el, block) {
  const tokens = codeTokens(block.lines || []);
  const lines = tokens.map((parts, i) => h('span', { class: 'cl', 'data-code-line': i + 1 },
    h('span', { class: 'cl-n', 'aria-hidden': 'true' }, String(i + 1)),
    h('span', { class: 'cl-m', 'aria-hidden': 'true' }),
    h('span', { class: 'cl-t' },
      parts.map((p) => (p.cls ? h('span', { class: p.cls }, p.text) : p.text)))));

  const hotText = h('p', { class: 'code-hotl' });
  const name = `${block.file || 'Code'}, region ${block.region || ''}`.trim();
  const scroller = h('div', {
    class: 'code-scroll', tabindex: '0', role: 'region', 'aria-label': name, 'data-own-keys': '',
  },
    h('pre', { class: 'code-pre' }, h('code', { class: `language-${block.language || 'text'}` }, lines)));
  const root = h('figure', { class: 'code', 'data-code-block': block.id || '' },
    h('figcaption', { class: 'code-cap' },
      h('span', { class: 'code-file' }, block.file || ''),
      h('span', { class: 'code-region' }, 'region ', h('b', null, block.region || '')),
      hotText),
    scroller);
  el.append(root);

  // Scroll the block, only when the marked lines are not all in view already.
  function bringIntoView(first, last) {
    const box = scroller.getBoundingClientRect();
    if (!box.height) return;
    const top = first.getBoundingClientRect().top - box.top + scroller.scrollTop;
    const bottom = last.getBoundingClientRect().bottom - box.top + scroller.scrollTop;
    const viewTop = scroller.scrollTop;
    const viewBottom = viewTop + scroller.clientHeight;
    if (top >= viewTop && bottom <= viewBottom) return;
    const lineHeight = first.getBoundingClientRect().height || 0;
    scroller.scrollTop = Math.max(0, top - CONTEXT_LINES * lineHeight);
  }

  function highlight(lineSet) {
    const set = lineSet instanceof Set ? lineSet : new Set();
    let first = null;
    let last = null;
    lines.forEach((line, i) => {
      if (set.has(i + 1)) {
        line.setAttribute('data-hot', '');
        if (!first) first = line;
        last = line;
      } else {
        line.removeAttribute('data-hot');
      }
    });
    const ranges = lineRanges(new Set([...set].filter((n) => n >= 1 && n <= lines.length)));
    clear(hotText).append(...(ranges
      ? [ranges.includes('–') || ranges.includes(',') ? 'This step runs lines ' : 'This step runs line ', h('b', null, ranges)]
      : ['This step does not run this code.']));
    if (first) bringIntoView(first, last);
  }

  function destroy() {
    root.remove();
  }

  return { highlight, destroy };
}
