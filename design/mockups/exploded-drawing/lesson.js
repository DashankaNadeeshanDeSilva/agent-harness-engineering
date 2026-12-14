// Lesson page for the Exploded Drawing mock-up: the top of lesson 02.2 and its stage,
// driven by compileRun snapshots through the assembly renderer.

import { compileRun } from './course-core/run.js';
import { fmtMetric } from './course-core/format.js';
import { createPlayer } from './course-core/player.js';
import { createAssembly, markSvg, kindWord } from './assembly.js';

const $ = id => document.getElementById(id);
const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => reducedQuery.matches || document.documentElement.dataset.motion === 'reduce';

const ROLE = {
  problem: 'M6 1.5L11 10.5H1z',
  technique: 'M2 2h8v8H2z',
  solution: 'M6 1.5a4.5 4.5 0 1 1 0 9a4.5 4.5 0 1 1 0-9z',
  'trade-off': 'M6 1L11 6L6 11L1 6z',
  insight: 'M6 2.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 1 1 0-7zM6 0.5a5.5 5.5 0 1 1 0 11a5.5 5.5 0 1 1 0-11z',
};
const ARROW = '<svg class="arr" viewBox="0 0 10 10" aria-hidden="true"><path d="M1 5h7M5 2l3 3-3 3"/></svg><span class="vh"> to </span>';

function esc(t) {
  return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

async function main() {
  const [lesson, index] = await Promise.all([
    fetch('data/02-2.json').then(r => r.json()),
    fetch('data/index.json').then(r => r.json()),
  ]);

  // Lesson head, from the lesson data.
  let part = null;
  let mod = null;
  for (const p of index.parts) for (const m of p.modules) if (m.lessons.some(l => l.id === lesson.id)) { part = p; mod = m; }
  $('crumbs').innerHTML = `<li><a href="index.html">Course map</a></li><li>${esc(part.title)}</li><li>${esc(mod.id + ' ' + mod.title)}</li><li aria-current="page">${esc(lesson.id)}</li>`;
  $('lesson-no').textContent = lesson.id;
  $('title').textContent = lesson.title;
  $('summary').textContent = lesson.summary;
  $('meta').innerHTML = [
    `${lesson.minutes} minutes`, `Tier: ${lesson.tier}`, `Before this: ${lesson.prerequisites.join(', ')}`, `Companion code: ${lesson.build}`,
  ].map(t => `<li>${esc(t)}</li>`).join('');
  $('problem').innerHTML = lesson.sections.problem; // the lesson's own built HTML
  document.title = `${lesson.id} ${lesson.title} · Agent harness course (Exploded Drawing mock-up)`;

  const variant = lesson.stage.variants[0];
  let variantOn = false;
  let run = compileRun(lesson.stage);
  const N = run.steps.length;
  $('minit').innerHTML = `<div><dt>Lesson</dt><dd>${esc(lesson.id)}</dd></div><div><dt>Section</dt><dd>Watch it run</dd></div><div><dt>Steps</dt><dd>${N}</dd></div>`;
  $('whatif').textContent = `What if: ${variant.label.toLowerCase()}`;
  $('whatif').dataset.label = variant.label;

  const stageEl = $('stage');
  const meta = () => ({ lesson: `${lesson.id} ${lesson.title}`, drawing: 'Watch it run', runLabel: variantOn ? `What if: ${variant.label}` : 'Main run' });
  let renderer = createAssembly(stageEl, run, meta());

  // Rail: segments, range and named chips.
  const scrub = $('scrub');
  scrub.max = String(N);
  const seen = new Set();
  let left = null;
  function buildRail() {
    $('segs').innerHTML = run.steps.map(() => '<span></span>').join('');
    $('chips').innerHTML = run.steps.map((s, i) =>
      `<li><button type="button" class="chip" data-go="${i}"><b>${i + 1}</b>${esc(s.name)}</button></li>`).join('');
  }
  buildRail();

  let shown = -1;
  let player = null;
  let force = false;

  function render(state, reason) {
    const i = state.index;
    const snap = run.steps[i];
    const moved = i !== shown;
    if (moved || force || reason === 'replay' || reason === 'rebuild') {
      const forward = shown >= 0 && i === shown + 1 && (reason === 'next' || reason === 'auto' || reason === 'goto');
      const animate = !reduced() && (forward || force || reason === 'replay');
      const prev = reason === 'replay' || force ? run.steps[i - 1] || null : (shown >= 0 ? run.steps[shown] : null);
      renderer.apply(prev, snap, { animate, speed: state.speed, reduced: reduced() });
      if (moved && shown >= 0) left = shown;
      shown = i;
      seen.add(i);
      paint(snap);
    }
    $('play').innerHTML = state.playing
      ? '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 2h3v10H3zM8 2h3v10H8z"/></svg>Pause'
      : '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 2l9 5-9 5z"/></svg>Play';
    $('play').setAttribute('aria-label', state.playing ? 'Pause' : 'Play the steps');
  }

  function paint(snap) {
    const i = snap.index;
    $('caption').innerHTML =
      `<div class="cap-name"><h3>${esc(snap.name)}</h3><span class="role"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="${ROLE[snap.role] || ROLE.technique}"/></svg>${esc(snap.role)}</span></div>` +
      `<p>${esc(snap.caption)}</p>`;
    $('metrics').innerHTML = run.metricsDef.map(m => {
      const est = m.id === 'window_tokens' ? ' <span class="est">est.</span>' : '';
      const ch = snap.changedMetrics.includes(m.id);
      return `<div data-metric="${m.id}" data-changed="${ch}"><dt>${esc(m.label)}${est}</dt>` +
        `<dd><span>${fmtMetric(snap.metrics[m.id], m.format)}</span><svg class="caret" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1l4 7H1z"/></svg>${ch ? '<span class="vh">changed</span>' : ''}</dd></div>`;
    }).join('');
    $('counter').textContent = `${i + 1} / ${N}`;
    $('back').disabled = i === 0;
    $('next').disabled = i === N - 1;
    scrub.value = String(i + 1);
    scrub.setAttribute('aria-valuetext', `Step ${i + 1} of ${N}: ${snap.name}`);
    [...$('segs').children].forEach((n, k) => {
      n.toggleAttribute('data-now', k === i);
      n.toggleAttribute('data-past', k < i);
    });
    for (const b of $('chips').querySelectorAll('.chip')) {
      const k = Number(b.dataset.go);
      if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.toggleAttribute('data-seen', seen.has(k));
      b.toggleAttribute('data-left', k === left && k !== i);
    }
    const cur = $('chips').querySelector('[aria-current]');
    if (cur && cur.parentElement.scrollIntoView) {
      const box = $('chips');
      const r = cur.getBoundingClientRect();
      const rb = box.getBoundingClientRect();
      if (r.left < rb.left || r.right > rb.right) box.scrollLeft += r.left - rb.left - 8;
    }
    $('ledger').innerHTML = snap.ledger.map(r =>
      `<tr data-ledger-row="${r.eventId}"${r.step === i + 1 ? ' data-now' : ''}><td class="num">${r.n}</td><td class="num">${r.step}</td>` +
      `<td>${esc(r.from)}${ARROW}${esc(r.to)}</td><td class="k-${r.kind}">${markSvg(r.kind)} ${esc(kindWord(r.kind))}</td>` +
      `<td>${esc(r.label)}</td><td class="num">${r.tokens == null ? '' : fmtMetric(r.tokens, 'int')}</td></tr>`).join('');
  }

  function makePlayer(at) {
    if (player) player.destroy();
    player = createPlayer({ steps: run.steps, onChange: render });
    if (at) player.goto(at); else render(player.state(), 'rebuild');
  }
  const q = new URLSearchParams(location.search);
  makePlayer(Math.max(0, Math.min(N - 1, (Number(q.get('step')) || 1) - 1)));

  $('back').addEventListener('click', () => player.back());
  $('next').addEventListener('click', () => player.next());
  $('play').addEventListener('click', () => player.toggle());
  scrub.addEventListener('input', () => player.goto(Number(scrub.value) - 1));
  $('chips').addEventListener('click', e => {
    const b = e.target.closest('[data-go]');
    if (b) player.goto(Number(b.dataset.go));
  });

  function toggleExplode() {
    renderer.setExploded(!renderer.exploded, { reduced: reduced() });
    $('explode').setAttribute('aria-pressed', String(renderer.exploded));
  }
  $('explode').addEventListener('click', toggleExplode);

  $('whatif').addEventListener('click', () => {
    variantOn = !variantOn;
    $('whatif').setAttribute('aria-pressed', String(variantOn));
    const at = player.state().index;
    const wasExploded = renderer.exploded;
    renderer.destroy();
    run = compileRun(lesson.stage, variantOn ? variant.id : null);
    renderer = createAssembly(stageEl, run, meta());
    buildRail();
    shown = -1;
    seen.clear();
    left = null;
    makePlayer(at);
    if (wasExploded) renderer.setExploded(true, { reduced: true });
  });

  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    if (t && (t.closest('input, textarea, select, [contenteditable]') || t.hasAttribute('data-own-keys'))) return;
    if (e.key === 'ArrowRight') { player.next(); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { player.back(); e.preventDefault(); }
    else if (e.key === ' ') { if (t && t.closest('button, a')) return; player.toggle(); e.preventDefault(); }
    else if (e.key === 'e' || e.key === 'E') toggleExplode();
    else if (/^[1-9]$/.test(e.key) && Number(e.key) <= N) player.goto(Number(e.key) - 1);
  });

  if (q.get('whatif') === '1') $('whatif').click();
  if (q.get('explode') === '1') toggleExplode();

  reducedQuery.addEventListener('change', () => render(player.state(), 'rebuild'));

  // For checks from the console: goto(step, {animate}) takes a 1-based step number.
  window.__ahc = {
    get run() { return run; },
    get renderer() { return renderer; },
    get player() { return player; },
    stage: {
      goto(step, { animate = false } = {}) {
        force = animate;
        player.goto(Math.max(0, Math.min(N - 1, step - 1)));
        force = false;
      },
      step: () => shown + 1,
    },
  };
}

main().catch(err => {
  $('stage').textContent = 'The stage could not load: ' + err.message;
  console.error(err);
});
