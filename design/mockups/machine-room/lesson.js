// Lesson page for the Machine Room mock-up: the top of lesson 02.2 and its stage.
// The stage is driven only by compileRun snapshots from the lesson's own data.

import { compileRun } from './course-core/run.js';
import { fmtMetric, fmtInt } from './course-core/format.js';
import { createPlayer } from './course-core/player.js';
import { createRoom } from './room.js';
import { KIND_WORD, markPath } from './iso.js';

const params = new URLSearchParams(location.search);
const theme = params.get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => params.get('motion') === 'reduce' || reducedQuery.matches;

const $ = s => document.querySelector(s);
const SVG = 'http://www.w3.org/2000/svg';

function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const k in attrs) {
    if (k === 'class') n.className = attrs[k];
    else if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]);
  }
  for (const c of kids) if (c !== null && c !== undefined) n.append(c);
  return n;
}

function kindMark(kind) {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 12 12');
  s.setAttribute('class', 'kmark k-' + kind);
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('d', markPath(kind, 6, 6, 4.5));
  p.setAttribute('fill-rule', 'evenodd');
  s.append(p);
  return s;
}

function arrow() {
  const w = h('span', { class: 'arrow' });
  w.innerHTML = '<svg viewBox="0 0 12 10" aria-hidden="true"><path d="M1 5h9M6.5 1.5 10 5 6.5 8.5"/></svg><span class="vh"> to </span>';
  return w;
}

async function main() {
  const [lesson, index] = await Promise.all([
    fetch('data/02-2.json').then(r => r.json()),
    fetch('data/index.json').then(r => r.json()),
  ]);
  renderTop(lesson, index);
  mountStage(lesson);
}

function renderTop(lesson, index) {
  let part = null, mod = null;
  for (const p of index.parts) for (const m of p.modules) if (m.lessons.some(l => l.id === lesson.id)) { part = p; mod = m; }
  document.title = lesson.title + ' · ' + index.title;
  $('#crumb-part').textContent = part ? 'Part ' + part.n + ', ' + part.title : '';
  $('#crumb-mod').textContent = mod ? mod.id + ' ' + mod.title : '';
  $('#crumb-id').textContent = lesson.id;
  $('#title').textContent = lesson.title;
  $('#summary').textContent = lesson.summary;
  const meta = $('#meta');
  const pre = lesson.prerequisites.join(', ');
  const items = [['Time', lesson.minutes + ' minutes'], ['Tier', lesson.tier], ['Builds', 'harness ' + lesson.build], ['Before this', pre || 'none']];
  for (const [k, v] of items) meta.append(h('div', {}, h('dt', {}, k), h('dd', {}, v)));
  // The lesson's own HTML, from its compiled bundle (our own file).
  $('#problem').innerHTML = lesson.sections.problem;
}

function mountStage(lesson) {
  const band = $('[data-stage]');
  const scene = $('#scene');
  let variant = null;
  let run = compileRun(lesson.stage);
  let room = createRoom(scene, run);
  let player = null;
  let shown = null;
  let forced;

  const chipsEl = $('#rail');
  const range = $('#scrub');
  const segs = $('#segs');
  const playBtn = $('#play');

  function buildRail() {
    chipsEl.textContent = '';
    segs.textContent = '';
    run.steps.forEach((s, i) => {
      const a = h('a', { href: '#step-' + (i + 1), 'data-step-link': i + 1 }, h('span', { class: 'n' }, String(i + 1)), h('span', { class: 'nm' }, s.name));
      a.addEventListener('click', ev => { ev.preventDefault(); player.goto(i); });
      chipsEl.append(h('li', {}, a));
      segs.append(h('span', {}));
    });
    range.max = String(run.steps.length);
  }

  function renderMetrics(snap) {
    const dl = $('#metrics');
    dl.textContent = '';
    for (const m of run.metricsDef) {
      const changed = snap.changedMetrics.includes(m.id);
      const est = m.id === 'window_tokens';
      const dd = h('dd', {}, h('span', { class: 'v' }, fmtMetric(snap.metrics[m.id], m.format)), est ? h('span', { class: 'est' }, ' est.') : null);
      if (changed) dd.append(h('span', { class: 'delta' }, h('span', { class: 'vh' }, ' (changed this step)')));
      dl.append(h('div', { 'data-metric': m.id, 'data-changed': changed ? '' : null }, h('dt', {}, m.label), dd));
    }
  }

  function renderLedger(snap) {
    const body = $('#ledger-body');
    body.textContent = '';
    for (const r of snap.ledger) {
      const now = r.step === snap.index + 1;
      body.append(h('tr', { 'data-ledger-row': r.eventId, class: now ? 'now' : null },
        h('td', { class: 'num' }, String(r.n)),
        h('td', {}, r.from, arrow(), r.to),
        h('td', { class: 'kind' }, kindMark(r.kind), ' ' + KIND_WORD[r.kind]),
        h('td', { class: 'lbl' }, r.label),
        h('td', { class: 'num' }, r.tokens === null ? '' : fmtInt(r.tokens))));
    }
  }

  function render(index, animate) {
    const snap = run.steps[index];
    const prev = shown;
    shown = snap;
    band.dataset.step = String(index + 1);
    $('#step-count').textContent = `${index + 1} / ${run.steps.length}`;
    $('#cap-role').textContent = snap.role;
    $('#cap-name').textContent = snap.name;
    $('#cap-text').textContent = snap.caption;
    range.value = String(index + 1);
    range.setAttribute('aria-valuetext', `Step ${index + 1} of ${run.steps.length}: ${snap.name}`);
    [...segs.children].forEach((s, i) => { s.className = i < index ? 'past' : i === index ? 'now' : ''; });
    chipsEl.querySelectorAll('a').forEach((a, i) => {
      if (i === index) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      a.classList.toggle('seen', i < index);
    });
    const cur = chipsEl.querySelector('[aria-current]');
    if (cur && cur.scrollIntoView && chipsEl.scrollWidth > chipsEl.clientWidth) {
      chipsEl.scrollTo({ left: cur.offsetLeft - chipsEl.clientWidth / 2 + cur.offsetWidth / 2, behavior: 'auto' });
    }
    renderMetrics(snap);
    renderLedger(snap);
    $('#back').disabled = index === 0;
    $('#next').disabled = index === run.steps.length - 1;
    const r = reduced();
    room.apply(prev, snap, { animate: animate && !r, speed: player ? player.state().speed : 1, reduced: r });
    history.replaceState(null, '', '#step-' + (index + 1));
  }

  function onChange(state, reason) {
    const prevIndex = shown ? shown.index : null;
    let animate = prevIndex !== null && (reason === 'next' || reason === 'auto' || reason === 'replay' || (reason === 'goto' && state.index === prevIndex + 1));
    if (forced !== undefined) animate = forced;
    if (reason === 'speed') animate = false;
    playBtn.setAttribute('aria-label', state.playing ? 'Pause' : 'Play');
    playBtn.dataset.playing = state.playing ? 'true' : 'false';
    if (reason === 'play' || reason === 'pause' || reason === 'speed') return;
    render(state.index, animate);
  }

  function start(index) {
    if (player) player.destroy();
    player = createPlayer({ steps: run.steps, onChange });
    buildRail();
    shown = null;
    player.goto(index);
  }

  const m = /#step-(\d+)/.exec(location.hash);
  start(m ? Math.max(0, Math.min(run.steps.length - 1, Number(m[1]) - 1)) : 0);

  $('#back').addEventListener('click', () => player.back());
  $('#next').addEventListener('click', () => player.next());
  playBtn.addEventListener('click', () => player.toggle());
  range.addEventListener('input', () => player.goto(Number(range.value) - 1));
  for (const r of document.querySelectorAll('input[name="speed"]')) {
    r.addEventListener('change', () => player.setSpeed(Number(r.value)));
  }

  const whatif = $('#whatif');
  whatif.addEventListener('click', () => {
    variant = variant ? null : 'missing-file';
    whatif.setAttribute('aria-pressed', variant ? 'true' : 'false');
    const at = player.state().index;
    room.destroy();
    run = compileRun(lesson.stage, variant);
    room = createRoom(scene, run);
    band.dataset.variant = variant || 'main';
    start(at);
  });

  document.addEventListener('keydown', ev => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const t = ev.target;
    if (t && (t.closest('input, textarea, select, [contenteditable]') || t.hasAttribute('data-own-keys'))) return;
    if (ev.key === 'ArrowRight') { ev.preventDefault(); player.next(); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); player.back(); }
    else if (ev.key === ' ') {
      if (t && t.closest('button, a')) return;
      ev.preventDefault(); player.toggle();
    } else if (/^[1-9]$/.test(ev.key)) {
      const n = Number(ev.key);
      if (n <= run.steps.length) { ev.preventDefault(); player.goto(n - 1); }
    }
  });

  let rz = 0;
  new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => room.resize()); }).observe(scene);

  // Hooks for checks from the console.
  const api = {
    goto(n, o = {}) { forced = o.animate; player.goto(n - 1); forced = undefined; },
    step: () => player.state().index + 1,
    player: () => player,
    run: () => run,
  };
  window.__mr = api;
  window.__ahc = { stage: api };
}

main().catch(err => {
  const p = document.getElementById('load-error');
  if (p) { p.hidden = false; p.textContent = 'The lesson data did not load: ' + err.message; }
});
