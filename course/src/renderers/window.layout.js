// Context window layout: a column of blocks, one per piece of the window, stacked from the
// top in window order, and a fill gauge against the capacity. Pure: numbers and strings
// only, no DOM. Heights share one scale across the whole run, so a block keeps its size
// from step to step; every block has a minimum height, so the smallest stay readable.

import { fmtInt } from '../core/format.js';

// 'ok' below 0.6, 'warn' below 0.85, else 'hot'.
export function gaugeLevel(fill) {
  if (fill < 0.6) return 'ok';
  if (fill < 0.85) return 'warn';
  return 'hot';
}

// The scale every step of a run shares: its largest window total and its most blocks.
export function windowScale(run) {
  let scaleTokens = 0;
  let maxBlocks = 0;
  for (const snap of (run && run.steps) || []) {
    scaleTokens = Math.max(scaleTokens, snap.window.total);
    maxBlocks = Math.max(maxBlocks, snap.window.blocks.length);
  }
  return { scaleTokens, maxBlocks };
}

export function layoutWindow(win, { height = 360, minBlock = 18, gap = 2, scaleTokens, maxBlocks } = {}) {
  const spare = Math.max(0, height - maxBlocks * (minBlock + gap));
  const per = scaleTokens > 0 ? spare / scaleTokens : 0;
  let y = 0;
  const blocks = win.blocks.map((b) => {
    const h = minBlock + per * b.tokens;
    const out = {
      id: b.id, y, h, kind: b.kind, label: b.label, tokens: b.tokens,
      cached: Boolean(b.cached), summary: Boolean(b.summary),
    };
    y += h + gap;
    return out;
  });
  const fill = win.capacity > 0 ? win.total / win.capacity : 0;
  return { blocks, fill, gauge: gaugeLevel(fill), used: `${fmtInt(win.total)} of ${fmtInt(win.capacity)} tokens` };
}

// The words a block carries besides its label: what colour alone must not tell.
export function blockTags(block) {
  const tags = [];
  if (block.summary) tags.push('summary');
  if (block.cached) tags.push('cached');
  return tags;
}
