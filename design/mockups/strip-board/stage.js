// The stage host: player, controls, keys, the what-if, compare mode and the ledger. The board
// renderer draws; listeners (the code listings) follow each step. Keys act only when focus is
// inside the stage or the board is on screen (owner decision); otherwise the page keeps them.

import { compileRun } from './course-core/run.js';
import { createPlayer } from './course-core/player.js';
import { fmtInt } from './course-core/format.js';
import { createBoard, h, backView } from './board.js';
import { CODE, KIND_NAME, indexRun, eventDetail } from './board.layout.js';
import { reducedMotion } from './page.js';

const ROLE_WORD = { problem: 'Problem', technique: 'Technique', solution: 'Solution', 'trade-off': 'Trade-off', insight: 'Insight' };
const ICON = {
  back: 'M12.5 5 7.5 10l5 5',
  next: 'M7.5 5l5 5-5 5',
  play: 'M7 4.8v10.4L15.5 10z',
  pause: 'M7.5 5v10M12.5 5v10',
  replay: 'M5 10a5 5 0 1 0 1.6-3.7M5 4.5v2.8h2.8',
};

function svgEl(tag, attrs) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

function icon(d) {
  const s = svgEl('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true', class: 'ic' });
  s.append(svgEl('path', { d }));
  return s;
}

export function arrow() {
  const s = svgEl('svg', { viewBox: '0 0 12 10', class: 'arr', 'aria-hidden': 'true' });
  s.append(svgEl('path', { d: 'M1 5h9M6.5 1.5 10 5 6.5 8.5' }));
  return h('span', { class: 'to' }, s, h('span', { class: 'vh' }, ' to '));
}

function rackColumn(title, snap) {
  return h('section', { class: 'cmp-col', 'aria-label': title },
    h('div', { class: 'plate' }, h('p', { class: 'pn' }, title, h('span', { class: 'pj' }, 'context window at this step')),
      h('p', { class: 'rack-count' }, fmtInt(snap.window.total), h('span', { class: 'u' }, ' tokens est.'))),
    h('ol', { class: 'mini-rack' }, ...snap.window.blocks.map(b => h('li', { class: 'mstrip', 'data-kind': b.kind },
      h('span', { class: 'band' }, h('span', { class: 'code' }, CODE[b.kind])),
      h('span', { class: 'm-label' }, b.label),
      h('span', { class: 'm-tok' }, fmtInt(b.tokens))))));
}

function diffText(d, unit) {
  if (!d) return `the same number of ${unit}s`;
  const n = Math.abs(d);
  return `${fmtInt(n)} ${d < 0 ? 'fewer' : 'more'} ${unit}${n === 1 ? '' : 's'}`;
}

export function createStageHost(lesson) {
  const reduced = reducedMotion();
  const variant = (lesson.stage.variants || [])[0];
  const runs = { main: compileRun(lesson.stage), what: variant ? compileRun(lesson.stage, variant.id) : null };
  let run = runs.main;
  let ix = indexRun(run);
  let shown = -1;
  let left = -1;
  let force = null;
  let renderer = null;
  let player = null;
  let lastSnap = null;
  let comparing = false;
  let onScreen = false;
  const open = new Set();
  const motion = [];
  const listeners = [];

  const root = h('section', { class: 'stage', 'data-stage': '', 'data-step': '1', 'aria-label': 'Stage: the run, step by step' });
  const mount = h('div', { class: 'stage-board' });
  const cmp = h('div', { class: 'compare', hidden: true, 'data-compare': '' });
  const view = h('div', { class: 'stage-view' }, mount, cmp);
  const runPlate = h('p', { class: 'run-plate' });
  const cmpBtn = runs.what ? h('button', { type: 'button', class: 'toggle', 'aria-pressed': 'false', 'data-compare-toggle': '' }, 'Compare runs') : null;
  const whatIf = variant ? h('button', { type: 'button', class: 'whatif', 'aria-pressed': 'false', 'data-whatif': variant.id }, `Run it as: ${variant.label}`) : null;

  const capName = h('h3', { class: 'cap-name' });
  const capN = h('span', { class: 'cap-n' });
  const capRole = h('span', { class: 'role-tag' });
  const capText = h('p', { class: 'cap-text' });
  const caption = h('div', { class: 'caption', 'aria-live': 'polite', 'aria-atomic': 'true' },
    h('div', { class: 'cap-top' }, capN, capName, capRole), capText);

  const btn = (ctl, label, d, cls = 'tb') => h('button', { type: 'button', class: cls, 'aria-label': label, 'data-ctl': ctl }, icon(d));
  const btnBack = btn('back', 'Back', ICON.back);
  const btnPlay = btn('play', 'Play', ICON.play, 'tb play');
  const btnNext = btn('next', 'Next', ICON.next);
  const btnReplay = btn('replay', 'Replay step', ICON.replay);
  const range = h('input', { type: 'range', class: 'scrub', min: '1', max: '1', step: '1', value: '1', 'aria-label': 'Step' });
  const segs = h('div', { class: 'segs', 'aria-hidden': 'true' });
  const speedSet = h('fieldset', { class: 'speed' }, h('legend', { class: 'vh' }, 'Speed'),
    ...[0.5, 1, 2].map(v => h('label', null, h('input', { type: 'radio', name: 'speed', value: String(v), checked: v === 1 }), `${v}×`)));
  const chips = h('ol', { class: 'chips', 'aria-label': 'Steps' });

  root.append(
    h('div', { class: 'stage-top' }, runPlate, chips),
    view,
    h('div', { class: 'controls' },
      h('div', { class: 'transport', role: 'group', 'aria-label': 'Stage controls' }, btnBack, btnPlay, btnNext, btnReplay),
      h('div', { class: 'rail' }, segs, range), speedSet, cmpBtn),
    caption);

  const ledgerBody = h('tbody');
  const ledger = h('section', { class: 'ledger', 'aria-labelledby': 'h-ledger' },
    h('h3', { id: 'h-ledger' }, 'What happened so far'),
    h('p', { class: 'ledger-note' }, 'The text record of the board. Open a row to turn its message over.'),
    h('div', { class: 'ledger-scroll', tabindex: '0', 'data-own-keys': '', role: 'region', 'aria-labelledby': 'h-ledger' },
      h('table', null, h('caption', { class: 'vh' }, 'Messages up to this step'),
        h('thead', null, h('tr', null, ...['#', 'From, to', 'Kind', 'Message', 'Tokens est.'].map(t => h('th', { scope: 'col' }, t)))),
        ledgerBody)));

  function buildRun() {
    if (renderer) renderer.destroy();
    if (player) player.destroy();
    ix = indexRun(run);
    renderer = createBoard(mount, run);
    player = createPlayer({ steps: run.steps, onChange });
    range.max = String(run.steps.length);
    range.parentElement.style.setProperty('--n', String(run.steps.length));
    segs.replaceChildren(...run.steps.map((s, i) => h('span', { class: 'seg', 'data-seg': i + 1 })));
    chips.replaceChildren(...run.steps.map((s, i) => h('li', null,
      h('a', { href: `#s${i + 1}`, class: 'chip', 'data-step-chip': i + 1 },
        h('span', { class: 'chip-n' }, String(i + 1)), h('span', { class: 'chip-t' }, s.name)))));
    runPlate.replaceChildren(h('span', { class: 'rp-k' }, 'Run'), run === runs.main ? 'As written' : variant.label);
    lastSnap = null;
    open.clear();
  }

  function ledgerRows(snap, n) {
    const rows = [];
    for (const r of snap.ledger) {
      const isOpen = open.has(r.eventId);
      const detailId = `lg-${r.eventId}`;
      const openBtn = h('button', { type: 'button', class: 'row-open', 'aria-expanded': String(isOpen), 'aria-controls': detailId }, r.label);
      openBtn.addEventListener('click', () => {
        if (open.has(r.eventId)) open.delete(r.eventId); else open.add(r.eventId);
        renderLedger(lastSnap, shown + 1);
        const again = ledgerBody.querySelector(`[aria-controls="${detailId}"]`);
        if (again) again.focus();
      });
      const kind = r.kind === 'transport' ? 'WIN' : CODE[r.kind];
      rows.push(h('tr', { 'data-ledger-row': r.eventId, 'data-now': r.step === n ? 'yes' : null },
        h('td', null, String(r.n)),
        h('td', { class: 'ft' }, r.from, arrow(), r.to),
        h('td', null, h('span', { class: 'kcode', 'data-kind': r.kind }, kind), ' ', r.kind === 'transport' ? 'window' : KIND_NAME[r.kind]),
        h('td', null, openBtn),
        h('td', { class: 'num' }, r.tokens === null ? '' : fmtInt(r.tokens))));
      if (isOpen) {
        const d = eventDetail(ix, r);
        rows.push(h('tr', { class: 'row-back', id: detailId },
          h('td', { colspan: '5' }, backView(r.kind, kind, d.fields, d.text))));
      }
    }
    return rows;
  }

  function renderLedger(snap, n) {
    for (const id of [...open]) if (!snap.ledger.some(r => r.eventId === id)) open.delete(id);
    ledgerBody.replaceChildren(...ledgerRows(snap, n));
  }

  function renderCompare(index) {
    if (!comparing) return;
    const a = runs.main.steps[Math.min(index, runs.main.steps.length - 1)];
    const b = runs.what.steps[Math.min(index, runs.what.steps.length - 1)];
    const dTok = b.window.total - a.window.total;
    const dStrip = b.window.blocks.length - a.window.blocks.length;
    cmp.replaceChildren(
      h('div', { class: 'cmp-racks' }, rackColumn('As written', a), rackColumn(variant.label, b)),
      h('p', { class: 'cmp-diff' }, `At step ${index + 1}, ${variant.label.toLowerCase()} holds ${diffText(dStrip, 'strip')} and ${diffText(dTok, 'token')} est.`));
  }

  function show(index, animate) {
    const snap = run.steps[index];
    for (const m of motion) { m.a.cancel(); if (m.el) m.el.remove(); }
    motion.length = 0;
    const speed = player.state().speed;
    renderer.apply(lastSnap, snap, { animate: animate && !comparing, speed, reduced });
    if (shown !== index && shown >= 0) left = shown;
    shown = index;
    const n = index + 1;
    const total = run.steps.length;
    root.dataset.step = String(n);
    capN.textContent = `${n} / ${total}`;
    capName.textContent = snap.name;
    capRole.replaceChildren(h('span', { class: 'rs', 'data-role': snap.role, 'aria-hidden': 'true' }), ROLE_WORD[snap.role] || snap.role);
    capText.textContent = snap.caption;
    if (animate) motion.push({ a: capText.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 }) });
    range.value = String(n);
    range.setAttribute('aria-valuetext', `Step ${n} of ${total}: ${snap.name}`);
    for (const seg of segs.children) {
      const sn = Number(seg.dataset.seg);
      seg.dataset.state = sn < n ? 'past' : sn === n ? 'now' : 'future';
    }
    for (const a of chips.querySelectorAll('a')) {
      const sn = Number(a.dataset.stepChip);
      if (sn === n) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      a.toggleAttribute('data-left', sn === left + 1 && sn !== n);
      a.dataset.seen = sn <= n ? 'yes' : 'no';
    }
    renderLedger(snap, n);
    renderCompare(index);
    btnBack.disabled = index === 0;
    btnNext.disabled = index === total - 1;
    lastSnap = snap;
    for (const fn of listeners) fn(snap);
  }

  function onChange(st, reason) {
    if (reason === 'play' || reason === 'pause' || reason === 'speed') {
      setPlay(st.playing);
      if (st.index === shown) return;
    }
    const animate = force !== null ? force : (reason === 'replay' || st.index === shown + 1);
    force = null;
    show(st.index, animate && !reduced);
    setPlay(st.playing);
  }

  function setPlay(on) {
    btnPlay.setAttribute('aria-label', on ? 'Pause' : 'Play');
    btnPlay.replaceChildren(icon(on ? ICON.pause : ICON.play));
  }

  function goto(n, opts = {}) {
    if (typeof opts.animate === 'boolean') force = opts.animate;
    player.goto(n - 1);
    force = null;
  }

  btnBack.addEventListener('click', () => player.back());
  btnNext.addEventListener('click', () => player.next());
  btnPlay.addEventListener('click', () => player.toggle());
  btnReplay.addEventListener('click', () => player.replay());
  range.addEventListener('input', () => goto(Number(range.value)));
  speedSet.addEventListener('change', e => player.setSpeed(Number(e.target.value)));
  chips.addEventListener('click', e => {
    const a = e.target.closest('a[data-step-chip]');
    if (!a) return;
    e.preventDefault();
    goto(Number(a.dataset.stepChip));
  });
  if (cmpBtn) {
    cmpBtn.addEventListener('click', () => {
      comparing = cmpBtn.getAttribute('aria-pressed') !== 'true';
      cmpBtn.setAttribute('aria-pressed', String(comparing));
      mount.hidden = comparing;
      cmp.hidden = !comparing;
      renderCompare(shown);
    });
  }
  if (whatIf) {
    whatIf.addEventListener('click', () => {
      const on = whatIf.getAttribute('aria-pressed') !== 'true';
      whatIf.setAttribute('aria-pressed', String(on));
      run = on ? runs.what : runs.main;
      const keep = shown;
      shown = -1;
      buildRun();
      goto(Math.min(keep, run.steps.length - 1) + 1, { animate: false });
    });
  }

  // Keys: only with focus in the stage, or with the board on screen. Never in form fields.
  const io = new IntersectionObserver(es => { for (const e of es) onScreen = e.isIntersecting && e.intersectionRatio >= 0.3; },
    { threshold: [0, 0.3, 0.6, 1] });
  io.observe(view);
  function onKey(e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target instanceof Element ? e.target : document.body;
    if (!root.contains(t) && !onScreen) return;
    if (t.closest('input, textarea, select, [contenteditable]')) return;
    if (t.closest('[data-own-keys]') && e.key.startsWith('Arrow')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); player.next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); player.back(); }
    else if (e.key === ' ') {
      if (t.closest('button, a, summary')) return;
      e.preventDefault();
      player.toggle();
    } else if (/^[1-9]$/.test(e.key) && Number(e.key) <= run.steps.length) goto(Number(e.key));
  }
  document.addEventListener('keydown', onKey);

  function start() {
    buildRun();
    const fromHash = /^#s(\d)$/.exec(location.hash);
    goto(fromHash ? Number(fromHash[1]) : 1, { animate: false });
    window.__board = { goto, root, get step() { return shown + 1; }, get onScreen() { return onScreen; } };
  }

  return { root, ledger, whatIf, start, mainRun: runs.main, onStep: fn => listeners.push(fn) };
}
