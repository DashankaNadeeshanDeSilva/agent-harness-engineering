// Compare runs: the context window of two runs at one step, as two flat racks side by side,
// and one line that states the computed difference. The comparison is about what the window
// holds, so it shows racks, not two boards.

import { h, clear } from '../core/dom.js';
import { fmtInt } from '../core/format.js';
import { createFlatRack } from './rack.js';

// "the same number of strips", "1 more strip", "30 fewer tokens"
function diffText(d, unit) {
  if (!d) return `the same number of ${unit}s`;
  const n = Math.abs(d);
  return `${fmtInt(n)} ${d < 0 ? 'fewer' : 'more'} ${unit}${n === 1 ? '' : 's'}`;
}

// The label inside a sentence: its first letter lowered, the rest kept ("the JSON is broken").
function inSentence(label) {
  const s = String(label);
  return s.charAt(0).toLowerCase() + s.slice(1);
}

// a, b: StepSnaps. What b's window holds, set against a's.
export function compareText(a, b, stepNumber, labelB) {
  const strips = b.window.blocks.length - a.window.blocks.length;
  const tokens = b.window.total - a.window.total;
  const tokenText = tokens ? `${diffText(tokens, 'token')} est.` : 'the same token estimate.';
  return `At step ${fmtInt(stepNumber)}, ${inSentence(labelB)} holds ${diffText(strips, 'strip')} and ${tokenText}`;
}

const JOB = 'context window at this step';

export function createCompare(el) {
  const racks = h('div', { class: 'cmp-racks' });
  const diff = h('p', { class: 'cmp-diff', 'data-compare-diff': '' });
  const root = h('div', { class: 'cmp' }, diff, racks);
  el.append(root);

  function update(a, b, stepNumber) {
    clear(racks).append(
      createFlatRack(a.snap, { title: a.label, job: JOB }),
      createFlatRack(b.snap, { title: b.label, job: JOB }));
    clear(diff).append(compareText(a.snap, b.snap, stepNumber, b.label));
  }

  function destroy() {
    root.remove();
  }

  return { update, destroy };
}
