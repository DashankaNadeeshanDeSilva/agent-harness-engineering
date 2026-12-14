// The what-if switch in "Try it": a labelled group of buttons, "As written" plus one per
// authored variant. The chosen one has aria-pressed="true" and a filled mark; the others
// have a hollow mark, so the choice does not rest on colour. Choosing calls
// onChoose(variantId), or onChoose(null) for "As written".

import { h } from '../core/dom.js';

let made = 0;

export function createWhatIf(el, { variants = [], onChoose } = {}) {
  const id = `whatif-${++made}`;
  const options = [{ id: null, label: 'As written' }, ...variants.map((v) => ({ id: v.id, label: v.label }))];
  let chosen = null;

  const status = h('p', { class: 'wi-status', 'aria-live': 'polite' });
  const buttons = options.map((o) => h('button', {
    type: 'button',
    class: 'wi-b',
    'data-variant': o.id === null ? '' : o.id,
    'aria-pressed': String(o.id === chosen),
    onclick: () => choose(o.id),
  }, h('span', { class: 'wi-m', 'aria-hidden': 'true' }), h('span', null, o.label)));

  const root = h('div', { class: 'whatif', 'data-whatif': '' },
    h('p', { class: 'wi-l', id }, 'Run the stage above'),
    h('div', { class: 'wi-g', role: 'group', 'aria-labelledby': id }, buttons),
    status);
  el.append(root);

  function sync() {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i].id === chosen)));
  }

  function choose(variantId) {
    const next = options.some((o) => o.id === variantId) ? variantId : null;
    if (next === chosen) return;
    chosen = next;
    sync();
    const label = options.find((o) => o.id === chosen).label;
    status.textContent = chosen === null
      ? 'The stage is back to the run as written, at step 1.'
      : `The stage now shows “${label}”, from step 1.`;
    if (typeof onChoose === 'function') onChoose(chosen);
  }

  function destroy() {
    root.remove();
  }

  return {
    choose,
    chosen: () => chosen,
    destroy,
  };
}
