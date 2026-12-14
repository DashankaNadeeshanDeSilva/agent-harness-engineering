// The metrics strip: one chip per metric the stage declares. A chip whose shown value
// changed in this step carries data-changed and a delta mark, not only a colour.

import { h } from '../core/dom.js';
import { fmtMetric } from '../core/format.js';

export function createMetrics(el, metricsDef) {
  const chips = new Map();
  const root = h('dl', { class: 'metrics', 'aria-label': 'Counts at this step' },
    (metricsDef || []).map((def) => {
      const value = h('dd', { class: 'mv' });
      const chip = h('div', { class: 'chip', 'data-metric': def.id },
        h('dt', null, def.label),
        value,
        h('span', { class: 'chg' }, h('span', { 'aria-hidden': 'true' }, 'Δ'), h('span', { class: 'vh' }, ' changed in this step')));
      chips.set(def.id, { chip, value, def });
      return chip;
    }));
  el.append(root);

  function update(snap) {
    const changed = new Set(snap.changedMetrics || []);
    for (const [id, { chip, value, def }] of chips) {
      value.textContent = fmtMetric(snap.metrics[id], def.format);
      chip.toggleAttribute('data-changed', changed.has(id));
    }
  }

  function destroy() {
    root.remove();
  }

  return { update, destroy };
}
