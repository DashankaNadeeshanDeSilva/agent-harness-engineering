// Window renderer: the context window as a column of blocks, first to last from the top, each
// with its label, its token count, its colour role and a word that names the role; a gauge
// of how full the window is against its capacity. apply() sets the final blocks, positions
// and text first; only then, when asked, does it fade new blocks in, slide moved ones and
// fade out removed ones. State first, motion second.

import { h } from '../core/dom.js';
import { fmtInt } from '../core/format.js';
import { windowScale, layoutWindow, blockTags, scaleText } from './window.layout.js';

const HEIGHT = 360;
const MOVE_MS = 420;
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const NOTE = 'Block heights have a minimum, so they are not to scale. Token counts are estimates at four characters per token.';

// The word on every block, so its role never depends on colour.
const KIND_MARK = {
  user: 'You',
  model: 'Model',
  'tool-call': 'Call',
  'tool-result': 'Result',
  system: 'System',
  error: 'Error',
};
const LEVEL_TEXT = { ok: 'Room to spare', warn: 'Filling up', hot: 'Close to the limit' };
const THRESHOLDS = [0.6, 0.85];

function pct(fill) {
  return `${Math.min(1, Math.max(0, fill)) * 100}%`;
}

function blockText(b) {
  const tags = blockTags(b);
  return `${b.label}, ${fmtInt(b.tokens)} tokens${tags.length ? ', ' + tags.join(', ') : ''}`;
}

// One block element. Its content is filled by fillBlock.
function makeBlock() {
  const mark = h('span', { class: 'win-mark' });
  const label = h('span', { class: 'win-label' });
  const tags = h('span', { class: 'win-tags' });
  const tokens = h('span', { class: 'win-tok' });
  const li = h('li', { class: 'win-block' }, mark, label, tags, tokens);
  return { li, mark, label, tags, tokens };
}

function fillBlock(parts, b) {
  const { li, mark, label, tags, tokens } = parts;
  li.className = `win-block k-${b.kind}`;
  li.setAttribute('data-kind', b.kind);
  li.toggleAttribute('data-cached', b.cached);
  li.toggleAttribute('data-summary', b.summary);
  li.setAttribute('title', blockText(b));
  li.style.top = `${b.y}px`;
  li.style.height = `${b.h}px`;
  mark.textContent = KIND_MARK[b.kind] || b.kind;
  label.textContent = b.label;
  tags.replaceChildren(...blockTags(b).map(t => h('span', { class: 'win-tag', 'data-tag': t }, t)));
  tokens.replaceChildren(fmtInt(b.tokens), h('span', { class: 'vh' }, ' tokens'));
}

function canAnimate(el) {
  return typeof el.animate === 'function';
}

export function createWindow(el, run) {
  const scale = windowScale(run);
  const layoutOf = (snap) => layoutWindow(snap.window, { height: HEIGHT, ...scale });

  const parts = new Map();   // block id -> its elements
  let running = [];

  const used = h('span', { class: 'win-used' });
  const level = h('span', { class: 'win-level' });
  const bar = h('span', { class: 'win-bar' });
  const track = h('span', { class: 'win-track', 'aria-hidden': 'true' },
    bar, THRESHOLDS.map(t => h('span', { class: 'win-tick', style: `left: ${pct(t)}` })));
  const gauge = h('div', {
    class: 'win-gauge', 'data-win-gauge': 'ok', role: 'meter', 'aria-label': 'Window used',
    'aria-valuemin': '0',
  }, h('span', { class: 'win-gauge-top' }, used, level), track);

  const col = h('ol', { class: 'win-col', style: `height: ${HEIGHT}px`, 'aria-label': 'Blocks in the window, first to last' });
  // Says what the column is drawn against; fullness is the gauge's to show.
  const scaleNote = h('p', { class: 'win-scale' }, scaleText(scale, run.capacity));
  const ghosts = h('div', { class: 'win-ghosts', 'aria-hidden': 'true' });
  const root = h('figure', { class: 'win-fig', 'data-renderer': 'window' },
    h('figcaption', { class: 'win-title' }, 'Context window'),
    gauge,
    h('div', { class: 'win-heads', 'aria-hidden': 'true' }, h('span', null, 'Block'), h('span', null, 'Tokens')),
    h('div', { class: 'win-stack' }, col, ghosts),
    scaleNote,
    h('p', { class: 'win-note' }, NOTE));
  el.append(root);

  function cancel() {
    for (const a of running) a.cancel();
    running = [];
    ghosts.replaceChildren();
  }

  function setState(L, win) {
    col.style.height = `${L.height}px`;
    const keep = new Set(L.blocks.map(b => b.id));
    for (const [id, p] of parts) {
      if (!keep.has(id)) {
        p.li.remove();
        parts.delete(id);
      }
    }
    const els = L.blocks.map((b) => {
      let p = parts.get(b.id);
      if (!p) {
        p = makeBlock();
        p.li.setAttribute('data-win-block', b.id);
        parts.set(b.id, p);
      }
      fillBlock(p, b);
      return p.li;
    });
    col.append(...els);   // window order is DOM order

    gauge.setAttribute('data-win-gauge', L.gauge);
    gauge.setAttribute('aria-valuemax', String(win.capacity));
    gauge.setAttribute('aria-valuenow', String(win.total));
    gauge.setAttribute('aria-valuetext', `${L.used}. ${LEVEL_TEXT[L.gauge]}.`);
    used.textContent = L.used;
    level.textContent = LEVEL_TEXT[L.gauge];
    bar.style.width = pct(L.fill);
    bar.toggleAttribute('data-some', L.fill > 0);
  }

  function animateFrom(prevL, L, speed) {
    const ms = MOVE_MS / (speed > 0 ? speed : 1);
    const before = new Map(prevL.blocks.map(b => [b.id, b]));
    const now = new Set(L.blocks.map(b => b.id));
    let fresh = 0;
    for (const b of L.blocks) {
      const li = parts.get(b.id).li;
      if (!canAnimate(li)) continue;
      const was = before.get(b.id);
      if (!was) {
        running.push(li.animate([
          { opacity: 0, transform: 'translateY(-10px)' },
          { opacity: 1, transform: 'none' },
        ], { duration: ms, delay: fresh * ms * 0.6, easing: EASE, fill: 'backwards' }));
        fresh += 1;
      } else if (Math.abs(was.y - b.y) > 0.5) {
        running.push(li.animate([
          { transform: `translateY(${was.y - b.y}px)` },
          { transform: 'none' },
        ], { duration: ms, easing: EASE }));
      }
    }
    // A removed block leaves a ghost that fades where it was. Its resting state is
    // invisible, so cancelling the fade leaves nothing on screen.
    for (const b of prevL.blocks) {
      if (now.has(b.id)) continue;
      const p = makeBlock();
      fillBlock(p, b);
      p.li.classList.add('win-ghost');
      p.li.removeAttribute('title');
      ghosts.append(p.li);
      if (canAnimate(p.li)) running.push(p.li.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }));
    }
    const fromFill = pct(prevL.fill);
    const toFill = pct(L.fill);
    if (fromFill !== toFill && canAnimate(bar)) {
      running.push(bar.animate([{ width: fromFill }, { width: toFill }], { duration: ms, easing: EASE }));
    }
  }

  function apply(prev, snap, { animate = false, speed = 1, reduced = false } = {}) {
    cancel();
    if (!snap) return;
    const L = layoutOf(snap);
    setState(L, snap.window);
    if (!animate || reduced || !prev) return;
    animateFrom(layoutOf(prev), L, speed);
  }

  function destroy() {
    cancel();
    parts.clear();
    root.remove();
  }

  return { apply, destroy };
}
