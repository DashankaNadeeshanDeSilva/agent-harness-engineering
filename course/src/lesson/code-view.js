// One code block of "Under the hood" as a printed listing: the file and region on its
// head, a status line naming the step and the lines it runs ([data-code-status], from
// hotStatus), then the numbered lines, those the step runs marked with data-hot. The code
// is set as text from the build's tokens, never as markup. The first marked line is
// brought into view by moving the listing's own scroll, never the page. The scroller is
// focusable and keeps its own arrow keys (data-own-keys tells the stage to leave them).

import { h } from '../core/dom.js';
import { codeTokens, hotLines, hotStatus } from './model.js';

const CONTEXT_LINES = 2;   // lines left above the first marked line when the listing scrolls

export function createCodeView(el, block) {
  const lines = codeTokens(block.lines || []).map((parts, i) => h('span', { class: 'cl', 'data-code-line': i + 1 },
    h('span', { class: 'cl-n', 'aria-hidden': 'true' }, String(i + 1)),
    h('span', { class: 'cl-t' }, parts.map((p) => (p.cls ? h('span', { class: p.cls }, p.text) : p.text)))));

  const status = h('p', { class: 'code-status', 'data-code-status': '' });
  const scroller = h('div', {
    class: 'code-scroll', tabindex: '0', role: 'region', 'aria-label': `${block.file || 'Code'}, region ${block.region || ''}`, 'data-own-keys': '',
  }, h('pre', { class: 'code-pre' }, h('code', null, lines)));
  const root = h('figure', { class: 'code', 'data-code-block': block.id || '' },
    h('figcaption', { class: 'code-cap' },
      h('span', { class: 'code-file' }, block.file || ''),
      h('span', { class: 'code-region' }, 'region ', h('b', null, block.region || ''))),
    status,
    scroller);
  el.append(root);

  // Scroll the listing, only when the marked lines are not all in view already.
  function bringIntoView(first, last) {
    const box = scroller.getBoundingClientRect();
    if (!box.height) return;
    const top = first.getBoundingClientRect().top - box.top + scroller.scrollTop;
    const bottom = last.getBoundingClientRect().bottom - box.top + scroller.scrollTop;
    if (top >= scroller.scrollTop && bottom <= scroller.scrollTop + scroller.clientHeight) return;
    scroller.scrollTop = Math.max(0, top - CONTEXT_LINES * (first.getBoundingClientRect().height || 0));
  }

  // Marks the lines the step runs and names them in the status line.
  function update(snap) {
    const set = hotLines(snap, block.id);
    let first = null;
    let last = null;
    lines.forEach((line, i) => {
      if (set.has(i + 1)) {
        line.setAttribute('data-hot', '');
        first = first || line;
        last = line;
      } else {
        line.removeAttribute('data-hot');
      }
    });
    status.textContent = hotStatus(snap, block.id);
    root.toggleAttribute('data-idle', !first);
    if (first) bringIntoView(first, last);
  }

  return { update, destroy: () => root.remove() };
}
