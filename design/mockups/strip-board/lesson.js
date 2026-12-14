// Lesson 02.2 mock-up page: the head from the lesson bundle, then "Watch it run" on the
// strip board. The stage host owns the player, the rail, keys and the what-if; the board
// renderer owns the board. Everything shown comes from compileRun snapshots.

import { compileRun } from './course-core/run.js';
import { createPlayer } from './course-core/player.js';
import { fmtInt, fmtMetric } from './course-core/format.js';
import { createBoard, h, struck, setStruck } from './board.js';
import { CODE, KIND_NAME } from './board.layout.js';
import { applyQuery, reducedMotion } from './page.js';

applyQuery();

const ROLE_WORD = { problem: 'Problem', technique: 'Technique', solution: 'Solution', 'trade-off': 'Trade-off', insight: 'Insight' };
const ICON = {
  back: 'M12.5 5 7.5 10l5 5',
  next: 'M7.5 5l5 5-5 5',
  play: 'M7 4.8v10.4L15.5 10z',
  pause: 'M7.5 5v10M12.5 5v10',
  replay: 'M5 10a5 5 0 1 0 1.6-3.7M5 4.5v2.8h2.8',
};

function icon(d) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 20 20');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', 'ic');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  s.append(p);
  return s;
}

function arrow() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 12 10');
  s.setAttribute('class', 'arr');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', 'M1 5h9M6.5 1.5 10 5 6.5 8.5');
  s.append(p);
  return h('span', { class: 'to' }, s, h('span', { class: 'vh' }, ' to '));
}

function place(index, id) {
  for (const part of index.parts) {
    for (const mod of part.modules) {
      const i = mod.lessons.findIndex(l => l.id === id);
      if (i >= 0) return { part, mod, n: i + 1, of: mod.lessons.length };
    }
  }
  return null;
}

function head(lesson, index, steps) {
  const p = place(index, lesson.id);
  const crumbs = p ? h('nav', { class: 'crumbs', 'aria-label': 'Where this lesson sits' },
    h('ol', null,
      h('li', null, h('a', { href: 'index.html' }, `Part ${p.part.n}: ${p.part.title}`)),
      h('li', null, `Module ${p.mod.id}: ${p.mod.title}`),
      h('li', { 'aria-current': 'page' }, `Lesson ${p.n} of ${p.of}`))) : null;
  return h('header', { class: 'lhead' },
    crumbs,
    h('h1', { class: 'ltitle' }, lesson.title),
    h('p', { class: 'lead' }, lesson.summary),
    h('p', { class: 'lmeta' },
      h('span', { class: 'lid' }, lesson.id),
      h('span', { class: 'tier', 'data-tier': lesson.tier }, h('span', { class: 'tm', 'aria-hidden': 'true' }), lesson.tier === 'core' ? 'Core' : lesson.tier),
      h('span', null, `${fmtInt(lesson.minutes)} min`),
      h('span', null, `${steps} steps`)));
}

function problem(lesson) {
  const tmp = document.createElement('div');
  tmp.innerHTML = lesson.sections.problem;
  const paras = [...tmp.querySelectorAll('p')].slice(0, 2);
  return h('section', { class: 'prose', 'aria-labelledby': 'h-problem' },
    h('h2', { id: 'h-problem' }, 'The problem'), ...paras,
    h('p', { class: 'cut' }, 'The rest of the lesson is not part of this mock-up.'));
}

function stage(lesson) {
  const reduced = reducedMotion();
  const runs = { main: compileRun(lesson.stage), what: null };
  let run = runs.main;
  let shown = -1;
  let left = -1;
  let force = null;
  let renderer = null;
  let player = null;
  let lastSnap = null;
  const motion = [];

  const root = h('section', { class: 'stage', 'data-stage': '', 'data-step': '1', 'aria-labelledby': 'h-watch' });
  const mount = h('div', { class: 'stage-board' });
  const variant = (lesson.stage.variants || [])[0];
  const whatIf = variant ? h('button', { type: 'button', class: 'whatif', 'aria-pressed': 'false', 'data-whatif': variant.id }, variant.label) : null;

  const capName = h('h3', { class: 'cap-name' });
  const capRole = h('span', { class: 'role-tag' });
  const capText = h('p', { class: 'cap-text' });
  const caption = h('div', { class: 'caption', 'aria-live': 'polite', 'aria-atomic': 'true' },
    h('div', { class: 'cap-top' }, h('span', { class: 'cap-n' }), capName, capRole), capText);

  const btnBack = h('button', { type: 'button', class: 'tb', 'aria-label': 'Back', 'data-ctl': 'back' }, icon(ICON.back));
  const btnPlay = h('button', { type: 'button', class: 'tb play', 'aria-label': 'Play', 'data-ctl': 'play' }, icon(ICON.play));
  const btnNext = h('button', { type: 'button', class: 'tb', 'aria-label': 'Next', 'data-ctl': 'next' }, icon(ICON.next));
  const btnReplay = h('button', { type: 'button', class: 'tb', 'aria-label': 'Replay step', 'data-ctl': 'replay' }, icon(ICON.replay));
  const range = h('input', { type: 'range', class: 'scrub', min: '1', max: '1', step: '1', value: '1', 'aria-label': 'Step' });
  const segs = h('div', { class: 'segs', 'aria-hidden': 'true' });
  const readout = h('span', { class: 'readout' });
  const speedSet = h('fieldset', { class: 'speed' }, h('legend', { class: 'vh' }, 'Speed'),
    ...[0.5, 1, 2].map(v => h('label', null, h('input', { type: 'radio', name: 'speed', value: String(v), checked: v === 1 }), `${v}×`)));
  const chips = h('ol', { class: 'chips', 'aria-label': 'Steps' });
  const controls = h('div', { class: 'controls' },
    h('div', { class: 'transport', role: 'group', 'aria-label': 'Stage controls' }, btnBack, btnPlay, btnNext, btnReplay),
    h('div', { class: 'rail' }, segs, range), readout, speedSet);

  const metrics = h('dl', { class: 'metrics' });
  const metricEls = new Map();
  const ledgerBody = h('tbody');
  const ledger = h('section', { class: 'ledger', 'aria-labelledby': 'h-ledger' },
    h('h3', { id: 'h-ledger' }, 'What happened so far'),
    h('div', { class: 'ledger-scroll', tabindex: '0', 'data-own-keys': '', role: 'region', 'aria-labelledby': 'h-ledger' },
      h('table', null, h('caption', { class: 'vh' }, 'Messages up to this step, the text equivalent of the board'),
        h('thead', null, h('tr', null, ...['#', 'From, to', 'Kind', 'Label', 'Tokens est.'].map(t => h('th', { scope: 'col' }, t)))),
        ledgerBody)));

  root.append(
    h('div', { class: 'stage-top' }, whatIf),
    mount, caption, controls, chips,
    h('div', { class: 'readings' }, metrics,
      h('p', { class: 'est' }, 'Token counts are estimates: about four characters per token.')));

  function buildRun() {
    if (renderer) renderer.destroy();
    if (player) player.destroy();
    renderer = createBoard(mount, run);
    player = createPlayer({ steps: run.steps, onChange });
    range.max = String(run.steps.length);
    range.parentElement.style.setProperty('--n', String(run.steps.length));
    segs.replaceChildren(...run.steps.map((s, i) => h('span', { class: 'seg', 'data-seg': i + 1 })));
    chips.replaceChildren(...run.steps.map((s, i) => h('li', null,
      h('a', { href: `#s${i + 1}`, class: 'chip', 'data-step-chip': i + 1, 'data-role': s.role },
        h('span', { class: 'chip-n' }, String(i + 1)), h('span', { class: 'chip-t' }, s.name)))));
    metrics.replaceChildren();
    metricEls.clear();
    for (const m of run.metricsDef) {
      const v = struck();
      const wrap = h('div', { 'data-metric': m.id }, h('dt', null, m.label), h('dd', null, v,
        m.id === 'window_tokens' ? h('span', { class: 'u' }, ' est.') : null,
        h('span', { class: 'delta' })));
      metricEls.set(m.id, { wrap, v, delta: wrap.querySelector('.delta'), format: m.format });
      metrics.append(wrap);
    }
    lastSnap = null;
  }

  function show(index, animate) {
    const snap = run.steps[index];
    for (const m of motion) { m.a.cancel(); if (m.el) m.el.remove(); }
    motion.length = 0;
    const speed = player.state().speed;
    renderer.apply(lastSnap, snap, { animate, speed, reduced });
    if (shown !== index && shown >= 0) left = shown;
    shown = index;
    const n = index + 1;
    root.dataset.step = String(n);
    capName.textContent = snap.name;
    root.querySelector('.cap-n').textContent = `${n} / ${run.steps.length}`;
    capRole.replaceChildren(h('span', { class: 'rs', 'data-role': snap.role, 'aria-hidden': 'true' }), ROLE_WORD[snap.role] || snap.role);
    capText.textContent = snap.caption;
    if (animate) motion.push({ a: capText.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 }) });
    range.value = String(n);
    range.setAttribute('aria-valuetext', `Step ${n} of ${run.steps.length}: ${snap.name}`);
    readout.textContent = `${n} / ${run.steps.length}`;
    for (const seg of segs.children) seg.dataset.state = Number(seg.dataset.seg) < n ? 'past' : Number(seg.dataset.seg) === n ? 'now' : 'future';
    for (const a of chips.querySelectorAll('a')) {
      const sn = Number(a.dataset.stepChip);
      if (sn === n) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      a.toggleAttribute('data-left', sn === left + 1 && sn !== n);
      a.dataset.seen = sn <= n ? 'yes' : 'no';
    }
    const cur = chips.querySelector('[aria-current]');
    if (cur && cur.scrollIntoView && animate) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    for (const [id, m] of metricEls) {
      const val = snap.metrics[id];
      const changed = snap.changedMetrics.includes(id);
      setStruck(m.v, fmtMetric(val, m.format), animate, motion, speed);
      m.wrap.toggleAttribute('data-changed', changed);
      const before = index > 0 ? run.steps[index - 1].metrics[id] : 0;
      m.delta.textContent = changed && typeof val === 'number' ? `${val - before >= 0 ? '+' : ''}${fmtInt(val - before)}` : '';
    }
    ledgerBody.replaceChildren(...snap.ledger.map(r => h('tr', { 'data-ledger-row': r.eventId, 'data-now': r.step === n ? 'yes' : null },
      h('td', null, String(r.n)),
      h('td', null, r.from, arrow(), r.to),
      h('td', null, h('span', { class: 'kcode', 'data-kind': r.kind }, r.kind === 'transport' ? 'WIN' : CODE[r.kind]), ' ', r.kind === 'transport' ? 'window' : KIND_NAME[r.kind]),
      h('td', null, r.label),
      h('td', { class: 'num' }, r.tokens === null ? '' : fmtInt(r.tokens)))));
    btnBack.disabled = index === 0;
    btnNext.disabled = index === run.steps.length - 1;
    lastSnap = snap;
  }

  function onChange(st, reason) {
    const forward = st.index === shown + 1;
    if (reason === 'play' || reason === 'pause' || reason === 'speed') {
      setPlay(st.playing);
      if (st.index === shown) return;
    }
    const animate = force !== null ? force : !reduced && (reason === 'replay' || forward);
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
    history.replaceState(null, '', `#s${a.dataset.stepChip}`);
  });
  if (whatIf) {
    whatIf.addEventListener('click', () => {
      const on = whatIf.getAttribute('aria-pressed') !== 'true';
      whatIf.setAttribute('aria-pressed', String(on));
      if (on && !runs.what) runs.what = compileRun(lesson.stage, variant.id);
      run = on ? runs.what : runs.main;
      const keep = shown;
      shown = -1;
      buildRun();
      goto(Math.min(keep, run.steps.length - 1) + 1, { animate: false });
    });
  }

  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t.closest && t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
    if (t.hasAttribute && t.hasAttribute('data-own-keys') && e.key.startsWith('Arrow')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); player.next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); player.back(); }
    else if (e.key === ' ') {
      if (t.closest && t.closest('button, a')) return;
      e.preventDefault(); player.toggle();
    } else if (/^[1-9]$/.test(e.key)) {
      const n = Number(e.key);
      if (n <= run.steps.length) goto(n);
    }
  });

  function start() {
    buildRun();
    const fromHash = /^#s(\d)$/.exec(location.hash);
    goto(fromHash ? Number(fromHash[1]) : 1, { animate: false });
    window.__board = { goto, get step() { return shown + 1; }, get player() { return player; }, root };
  }
  return { root, ledger, start };
}

async function main() {
  const app = document.getElementById('app');
  try {
    const [lesson, index] = await Promise.all([
      fetch('data/02-2.json').then(r => r.json()),
      fetch('data/index.json').then(r => r.json()),
    ]);
    document.title = `${lesson.id} ${lesson.title} · Agent harness course`;
    const st = stage(lesson);
    const watch = h('section', { class: 'watch', 'aria-labelledby': 'h-watch' },
      h('h2', { id: 'h-watch' }, 'Watch it run'),
      h('p', { class: 'watch-lead' }, 'The board is the harness. Strips in the rack are the window it keeps; the dark slot is the model; the printer at the foot runs the tool. Hover or focus a strip to lift it and read it; press it to turn it over.'),
      h('p', { class: 'keys' }, 'Keys: ', h('kbd', null, 'Left'), ' and ', h('kbd', null, 'Right'), ' step, ', h('kbd', null, 'Space'), ' plays, ', h('kbd', null, '1'), ' to ', h('kbd', null, '9'), ' jump.'));
    app.replaceChildren(head(lesson, index, lesson.stage.steps.length), problem(lesson), watch,
      h('div', { class: 'board-col' }, st.root), st.ledger);
    st.start();
  } catch (err) {
    app.replaceChildren(h('p', { class: 'load-error' }, `The lesson data did not load (${err.message}). Serve this folder over HTTP and reload.`));
  }
}

main();
