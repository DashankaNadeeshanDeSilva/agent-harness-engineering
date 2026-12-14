// Lesson sections in the strip language: the printed code listing (in step with the stage),
// the checks (graded in memory only), the frameworks and the sources. Text and data come
// from the lesson bundle unchanged.

import { h } from './board.js';
import { CODE } from './board.layout.js';
import { fmtInt } from './course-core/format.js';

const SVGNS = 'http://www.w3.org/2000/svg';

export function svgMark(d, cls) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 12 12');
  s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVGNS, 'path');
  p.setAttribute('d', d);
  s.append(p);
  return s;
}

const RIGHT = 'M2.2 6.4 5 9.2 9.8 3';
const WRONG = 'M3 3l6 6M9 3l-6 6';

// "lines 23 to 28, 30": ranges as words, no dash glyph needed.
function rangeText(ranges) {
  return ranges.map(([a, b]) => (a === b ? `${a}` : `${a} to ${b}`)).join(', ');
}

// ---- Under the hood: a printed listing whose hot lines follow the stage ----

export function createListing(id, block) {
  const lines = block.lines.map((html, i) => {
    const code = h('code', { class: 'ln-code' });
    code.innerHTML = html || ' ';
    return h('li', { 'data-code-line': i + 1 }, h('span', { class: 'ln-n', 'aria-hidden': 'true' }, String(i + 1)), code);
  });
  const status = h('p', { class: 'lst-status', 'aria-live': 'polite' });
  const el = h('figure', { class: 'listing', 'data-code-block': id },
    h('figcaption', { class: 'lst-head' },
      h('span', { class: 'band' }, h('span', { class: 'code' }, 'CODE')),
      h('span', { class: 'lst-file' }, block.file),
      h('span', { class: 'lst-region' }, `region ${block.region}`)),
    status,
    h('div', { class: 'lst-scroll', tabindex: '0', 'data-own-keys': '', role: 'region', 'aria-label': `${block.file}, region ${block.region}` },
      h('ol', { class: 'lst-lines' }, ...lines)));
  return {
    el,
    update(snap) {
      const ranges = (snap.code && snap.code[id]) || [];
      const hot = new Set();
      for (const [a, b] of ranges) for (let n = a; n <= b; n++) hot.add(n);
      lines.forEach((li, i) => li.toggleAttribute('data-hot', hot.has(i + 1)));
      status.textContent = ranges.length
        ? `Step ${snap.index + 1}, ${snap.name}: lines ${rangeText(ranges)}.`
        : `Step ${snap.index + 1}, ${snap.name}: no lines in this region.`;
      el.toggleAttribute('data-idle', !ranges.length);
    },
  };
}

// ---- Check: each item a strip of options; grading here is in memory only ----

function miniRack(snap) {
  return h('ol', { class: 'mini-rack', 'aria-label': `The window at step ${snap.index + 1}` },
    ...snap.window.blocks.map(b => h('li', { class: 'mstrip', 'data-kind': b.kind },
      h('span', { class: 'band' }, h('span', { class: 'code' }, CODE[b.kind])),
      h('span', { class: 'm-label' }, b.label),
      h('span', { class: 'm-tok' }, fmtInt(b.tokens)))));
}

export function createCheck(item, run, n) {
  const uid = `chk-${item.id}`;
  const type = item.multiple ? 'checkbox' : 'radio';
  const opts = item.options.map((o, i) => {
    const input = h('input', { type, name: uid, value: String(i), id: `${uid}-${i}` });
    const why = h('p', { class: 'opt-why', hidden: true }, o.why);
    const verdict = h('span', { class: 'opt-verdict' });
    const li = h('li', { class: 'opt' }, h('label', { for: `${uid}-${i}` }, input, h('span', { class: 'opt-text' }, o.text)), verdict, why);
    return { o, input, why, verdict, li };
  });
  const result = h('p', { class: 'chk-result', 'aria-live': 'polite' });
  const submit = h('button', { type: 'submit', class: 'chk-go' }, 'Check my answer');
  const again = h('button', { type: 'button', class: 'chk-again', hidden: true }, 'Try again');
  let frozen = null;
  let reveal = null;
  if (item.kind === 'predict') {
    const at = run.steps.findIndex(s => s.id === item.before);
    if (at > 0) {
      frozen = h('div', { class: 'chk-stage' },
        h('p', { class: 'chk-stage-l' }, `The run, stopped after step ${at}: ${run.steps[at - 1].name}`), miniRack(run.steps[at - 1]));
      reveal = h('div', { class: 'chk-stage', hidden: true },
        h('p', { class: 'chk-stage-l' }, `The run at step ${at + 1}, the step you predicted: ${run.steps[at].name}`), miniRack(run.steps[at]));
    }
  }
  const form = h('form', { class: 'check', 'data-check': item.id, novalidate: true },
    h('fieldset', null,
      h('legend', null,
        h('span', { class: 'band' }, h('span', { class: 'code' }, `Q${n}`)),
        h('span', { class: 'chk-prompt' }, item.prompt)),
      frozen,
      item.multiple ? h('p', { class: 'chk-hint' }, 'Choose every one that applies.') : null,
      h('ul', { class: 'opts' }, ...opts.map(x => x.li))),
    h('div', { class: 'chk-actions' }, submit, again), result, reveal);

  form.addEventListener('submit', e => {
    e.preventDefault();
    const chosen = opts.filter(x => x.input.checked);
    if (!chosen.length) { result.textContent = 'Choose an answer first.'; return; }
    const right = opts.every(x => x.input.checked === x.o.correct);
    form.dataset.result = right ? 'right' : 'wrong';
    for (const x of opts) {
      const state = x.input.checked ? (x.o.correct ? 'right' : 'wrong') : (x.o.correct ? 'missed' : '');
      x.li.dataset.state = state;
      x.why.hidden = !(x.input.checked || x.o.correct);
      x.verdict.replaceChildren(...(state ? [svgMark(state === 'wrong' ? WRONG : RIGHT, 'mk'),
        { right: 'Right', wrong: 'Not right', missed: 'Also right' }[state]] : []));
      x.input.disabled = true;
    }
    result.textContent = right ? 'Right.' : 'Not quite: the notes under each option say why.';
    submit.hidden = true;
    again.hidden = false;
    if (reveal) reveal.hidden = false;
  });
  again.addEventListener('click', () => {
    delete form.dataset.result;
    for (const x of opts) { x.input.disabled = false; x.input.checked = false; x.why.hidden = true; x.verdict.replaceChildren(); delete x.li.dataset.state; }
    result.textContent = '';
    submit.hidden = false;
    again.hidden = true;
    if (reveal) reveal.hidden = true;
    opts[0].input.focus();
  });
  return form;
}

// ---- Frameworks, sources, terms ----

function linkText(url) {
  const u = new URL(url);
  return u.host.replace(/^www\./, '') + (u.pathname === '/' ? '' : u.pathname.replace(/\/$/, ''));
}

export function frameworkList(list) {
  const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name));
  return h('ul', { class: 'fw' }, ...sorted.map(f => h('li', { class: 'fw-item' },
    h('p', { class: 'fw-head' }, h('span', { class: 'fw-name' }, f.name), h('span', { class: 'fw-vendor' }, f.vendor)),
    h('p', { class: 'fw-text' }, f.text),
    h('p', { class: 'fw-meta' }, `Read ${f.as_of}: `, h('a', { href: f.source }, linkText(f.source))))));
}

export function sourceList(list) {
  return h('ol', { class: 'src' }, ...list.map(s => h('li', null,
    h('span', { class: 'src-t' }, s.title), ' ', h('span', { class: 'src-o' }, `${s.org}, ${s.date}.`), ' ',
    h('a', { href: s.url }, linkText(s.url)))));
}

export function termList(terms) {
  return h('dl', { class: 'terms' }, ...terms.map(t => h('div', { id: `term-${t.term.replace(/\W+/g, '-')}` },
    h('dt', null, t.term), h('dd', null, t.definition))));
}

// First use of each term in the prose becomes a link to its definition.
export function markTerms(root, terms) {
  const sorted = [...terms].sort((a, b) => b.term.length - a.term.length);
  for (const t of sorted) {
    const re = new RegExp(`\\b${t.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`, 'i');
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => (n.parentElement.closest('code, pre, a, h1, h2, h3, .lhead, .terms-box, .stage, .ledger, .listing, .check, .sindex') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const m = re.exec(n.data);
      if (!m) continue;
      const after = n.splitText(m.index);
      after.splitText(m[0].length);
      const a = h('a', { class: 'term', href: `#term-${t.term.replace(/\W+/g, '-')}`, title: t.definition }, after.data);
      after.replaceWith(a);
      break;
    }
  }
}

