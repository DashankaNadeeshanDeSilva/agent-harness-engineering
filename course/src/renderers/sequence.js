// Sequence renderer: lanes for you, the harness, the model and the tool, and one arrow per
// message. Everything is drawn once at mount; apply() only sets each row's state, then may
// move a dot along the rows of the current step. State first, motion second.

import { svg, h } from '../core/dom.js';
import { layoutSequence, rowStates } from './sequence.layout.js';

const KIND_NAME = {
  user: 'Your message',
  model: 'Model reply',
  'tool-call': 'Tool call',
  'tool-result': 'Tool result',
  system: 'System',
  error: 'Error',
  transport: 'Request',
};
const KIND_ORDER = ['user', 'transport', 'model', 'tool-call', 'tool-result', 'error', 'system'];
const DOT_MS = 650;
const MARK = 4.5;   // half the size of a kind mark

// The shape that tells a row's kind without colour, centred on (x, y).
function kindMark(kind, x, y) {
  const s = MARK;
  const cls = 'seq-mark';
  switch (kind) {
    case 'user': return svg('circle', { class: cls, cx: x, cy: y, r: s });
    case 'model': return svg('path', { class: cls, d: `M${x} ${y - s - 1}L${x + s + 1} ${y}L${x} ${y + s + 1}L${x - s - 1} ${y}Z` });
    case 'tool-call': return svg('rect', { class: cls, x: x - s, y: y - s, width: 2 * s, height: 2 * s });
    case 'tool-result': return svg('rect', { class: cls + ' hollow', x: x - s + 0.75, y: y - s + 0.75, width: 2 * s - 1.5, height: 2 * s - 1.5 });
    case 'error': return svg('path', { class: cls + ' cross', d: `M${x - s} ${y - s}L${x + s} ${y + s}M${x + s} ${y - s}L${x - s} ${y + s}` });
    case 'system': return svg('path', { class: cls + ' hollow', d: `M${x} ${y - s}L${x + s} ${y}L${x} ${y + s}L${x - s} ${y}Z` });
    default: return svg('path', { class: cls + ' bar', d: `M${x} ${y - s}V${y + s}` });
  }
}

function arrowHead(x, y, dir) {
  const back = x - 8 * dir;
  return svg('path', { class: 'seq-head', d: `M${x} ${y}L${back} ${y - 4}L${back} ${y + 4}Z` });
}

function canAnimate(el) {
  return typeof el.animate === 'function';
}

export function createSequence(el, run) {
  const layout = layoutSequence(run);
  const { width, height, lanes, rows } = layout;
  const laneLabel = new Map(lanes.map(l => [l.id, l.label]));
  const fromTo = new Map();
  for (const snap of run.steps) for (const m of snap.sequence.messages) fromTo.set(m.eventId, m);

  const rowEls = new Map();
  const stepEls = new Map();   // step number -> its gutter label
  const dots = svg('g', { class: 'seq-dots', 'aria-hidden': 'true' });
  let running = [];

  const laneEls = lanes.map(l => svg('g', { class: 'seq-lane' },
    svg('text', { class: 'seq-lane-l', x: l.x, y: 18, 'text-anchor': 'middle' }, l.label),
    svg('line', { class: 'seq-life', x1: l.x, x2: l.x, y1: 28, y2: height - 6 })));

  const rowGroup = svg('g', { class: 'seq-rows' });
  let lastStep = 0;
  for (const r of rows) {
    if (r.step !== lastStep) {
      lastStep = r.step;
      const tag = svg('g', { class: 'seq-step', 'data-state': 'future', 'aria-hidden': 'true' },
        svg('rect', { x: 0, y: r.y - 10, width: 24, height: 20 }),
        svg('text', { x: 12, y: r.y + 4.5, 'text-anchor': 'middle' }, String(r.step)));
      stepEls.set(r.step, tag);
      rowGroup.append(tag);
    }
    const m = fromTo.get(r.eventId) || {};
    const title = `Step ${r.step}. ${laneLabel.get(m.from) || ''} to ${laneLabel.get(m.to) || ''}: ${r.label} (${KIND_NAME[r.kind] || r.kind})`;
    const g = svg('g', {
      class: `seq-row k-${r.kind}`, 'data-seq-row': r.eventId, 'data-kind': r.kind, 'data-state': 'future',
    },
    svg('title', null, title),
    svg('line', { class: 'seq-line', x1: r.x1, x2: r.x2, y1: r.y, y2: r.y }),
    arrowHead(r.x2, r.y, r.dir),
    kindMark(r.kind, r.x1 + MARK * r.dir, r.y),
    svg('text', { class: 'seq-label', x: (r.x1 + r.x2) / 2, y: r.y - 8, 'text-anchor': 'middle' }, r.label));
    rowEls.set(r.eventId, g);
    rowGroup.append(g);
  }

  const names = lanes.map(l => l.label.toLowerCase()).join(', ');
  const drawing = svg('svg', {
    class: 'seq', viewBox: `0 0 ${width} ${height}`, role: 'group',
    'aria-label': `Messages between ${names}, one arrow per message, in order.`,
  }, laneEls, rowGroup, dots);

  const kinds = KIND_ORDER.filter(k => rows.some(r => r.kind === k));
  const key = h('ul', { class: 'seq-key', 'aria-label': 'Arrow kinds' },
    kinds.map(k => h('li', { class: `k-${k}` },
      svg('svg', { viewBox: '0 0 14 14', 'aria-hidden': 'true', focusable: 'false' }, kindMark(k, 7, 7)),
      KIND_NAME[k])));

  const root = h('figure', { class: 'seq-fig', 'data-renderer': 'sequence' }, drawing, key);
  el.append(root);

  function cancel() {
    for (const a of running) a.cancel();
    running = [];
    while (dots.firstChild) dots.firstChild.remove();
  }

  function apply(prev, snap, { animate = false, speed = 1, reduced = false } = {}) {
    cancel();
    const n = snap ? snap.index + 1 : 0;
    const states = rowStates(layout, n);
    for (const [id, state] of states) rowEls.get(id).setAttribute('data-state', state);
    for (const [step, tag] of stepEls) {
      tag.setAttribute('data-state', step < n ? 'past' : step === n ? 'now' : 'future');
    }
    if (!animate || reduced) return;

    const ms = DOT_MS / (speed > 0 ? speed : 1);
    const now = rows.filter(r => states.get(r.eventId) === 'now');
    now.forEach((r, i) => {
      const dot = svg('circle', { class: `seq-dot k-${r.kind}`, cx: 0, cy: 0, r: 4 });
      dots.append(dot);
      if (!canAnimate(dot)) return;
      const at = (x) => `translate(${x}px, ${r.y}px)`;
      running.push(dot.animate([
        { transform: at(r.x1), opacity: 0 },
        { opacity: 1, offset: 0.12 },
        { transform: at(r.x2), opacity: 1, offset: 0.88 },
        { transform: at(r.x2), opacity: 0 },
      ], { duration: ms, delay: i * ms, easing: 'ease-out', fill: 'backwards' }));
    });
  }

  function destroy() {
    cancel();
    root.remove();
  }

  return { apply, destroy };
}
