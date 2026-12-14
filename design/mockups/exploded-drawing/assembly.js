// The "assembly" renderer: the context window drawn as an exploded axonometric assembly of
// plates on a drafting sheet, with the model as a housing in section and the tool opened in a
// detail circle. createAssembly(el, run, meta) -> { apply(prev, snap, opts), setExploded, destroy }.
// State first, motion second: apply() sets the final scene synchronously, then may animate.

import { fmtInt } from './course-core/format.js';
import {
  SHEET, PLATE, BENCH, YOU, HOUSING, TOOL, DETAIL, iso, slabFaces, breakLine, layoutPlates,
  stackTop, requests, dimension, stepMessages, housingLoad, detailView, stamps, eventNotes,
  camera, actorPoint, newBlockIds, addedAt, NARROW_VIEW,
} from './assembly.layout.js';

const NS = 'http://www.w3.org/2000/svg';
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const KIND_WORD = {
  user: 'user', model: 'model', 'tool-call': 'tool call', 'tool-result': 'tool result',
  system: 'system', error: 'error', transport: 'request',
};
const MARK = {
  system: 'M-3.6 -3.6h7.2v7.2h-7.2z',
  user: 'M0 -4a4 4 0 1 1 0 8a4 4 0 1 1 0-8z',
  model: 'M0 -4.8L4.8 0L0 4.8L-4.8 0z',
  'tool-call': 'M0 -4.4L4.6 3.8H-4.6z',
  'tool-result': 'M0 4.4L4.6 -3.8H-4.6z',
  error: 'M-3.8 -3.8L3.8 3.8M3.8 -3.8L-3.8 3.8',
  transport: 'M-4 0H4',
};

export function kindWord(kind) { return KIND_WORD[kind] || kind; }

// An inline SVG shape mark for a role, for HTML (tables, captions).
export function markSvg(kind) {
  return `<svg class="mk k-${kind}" viewBox="-6 -6 12 12" width="12" height="12" aria-hidden="true"><path d="${MARK[kind] || MARK.transport}"/></svg>`;
}

function s(tag, attrs, parent, text) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text != null) n.textContent = text;
  if (parent) parent.appendChild(n);
  return n;
}

function esc(t) {
  return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function camT(c) { return `translate(${c.tx}px, ${c.ty}px) scale(${c.s})`; }

export function createAssembly(el, run, meta = {}) {
  const notes = eventNotes(run);
  const toolName = (() => {
    for (const st of run.steps) for (const e of st.events) if (e.type === 'tool.call') return e.name;
    return 'tool';
  })();
  let anims = [];
  let exploded = false;
  let last = null;
  let lastCam = null;
  const narrow = window.matchMedia('(max-width: 720px)');

  el.classList.add('sheet');
  el.innerHTML = `
    <div class="sheet-draw">
      <svg class="dwg" viewBox="0 0 ${SHEET.w} ${SHEET.h}" role="img" aria-labelledby="dwg-t">
        <title id="dwg-t">Drawing of the context window</title>
        <defs>
          <pattern id="p-grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" class="g-fine"/></pattern>
          <pattern id="p-grid5" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M80 0H0V80" class="g-major"/></pattern>
          <pattern id="p-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="hatch-bg"/><path d="M0 0V6" class="hatch-l"/></pattern>
          <clipPath id="c-detail"><circle cx="${DETAIL.cx}" cy="${DETAIL.cy}" r="${DETAIL.r - 1}"/></clipPath>
        </defs>
        <g class="cam cam-grid"></g>
        <g class="cam cam-cons"></g>
        <g class="cam cam-parts"></g>
      </svg>
    </div>
    <div class="sheet-side">
      <table class="parts">
        <caption>Parts list: the window, one row per plate</caption>
        <thead><tr><th scope="col">Item</th><th scope="col">Part</th><th scope="col">Kind</th><th scope="col" class="num">Tokens <span class="est">est.</span></th></tr></thead>
        <tbody></tbody>
        <tfoot><tr><th scope="row" colspan="3">Total, sent whole on every request</th><td class="num" data-total></td></tr></tfoot>
      </table>
    </div>
    <dl class="tblock">
        <div class="tb-wide"><dt>Drawing</dt><dd>${esc(meta.drawing || 'Watch it run')}</dd></div>
        <div><dt>Lesson</dt><dd>${esc(meta.lesson || '')}</dd></div>
        <div class="tb-r"><dt>Sheet</dt><dd data-tb="sheet"></dd></div>
        <div><dt>Run</dt><dd data-tb="run">${esc(meta.runLabel || 'Main run')}</dd></div>
        <div class="tb-r"><dt>Scale</dt><dd>Not to scale</dd></div>
        <div class="tb-wide"><dt>Revision</dt><dd data-tb="rev"></dd></div>
        <div class="tb-wide tb-stamps"><dt>Stamp</dt><dd data-tb="stamp"></dd></div>
    </dl>`;

  const svg = el.querySelector('svg');
  const [gGrid, gCons, gParts] = svg.querySelectorAll('.cam');
  const tbody = el.querySelector('tbody');
  const total = el.querySelector('[data-total]');
  const tb = k => el.querySelector(`[data-tb="${k}"]`);

  // Fixed drawing: grid, sheet frame with zone marks, You, bench, housing, tool, detail B.
  s('rect', { x: -800, y: -600, width: 2560, height: 1800, fill: 'url(#p-grid)' }, gGrid);
  s('rect', { x: -800, y: -600, width: 2560, height: 1800, fill: 'url(#p-grid5)' }, gGrid);
  s('rect', { x: 10, y: 10, width: SHEET.w - 20, height: SHEET.h - 20, class: 'frame' }, gGrid);
  s('rect', { x: 22, y: 22, width: SHEET.w - 44, height: SHEET.h - 44, class: 'frame-in' }, gGrid);
  for (let i = 0; i < 8; i += 1) {
    const x = 22 + (i + 0.5) * (SHEET.w - 44) / 8;
    s('text', { x, y: 19, class: 'zone' }, gGrid, String(i + 1));
    s('text', { x, y: SHEET.h - 13, class: 'zone' }, gGrid, String(i + 1));
    if (i) {
      const xl = 22 + i * (SHEET.w - 44) / 8;
      s('path', { d: `M${xl} 10V22M${xl} ${SHEET.h - 22}V${SHEET.h - 10}`, class: 'frame-in' }, gGrid);
    }
  }
  'ABCD'.split('').forEach((L, i) => {
    const y = 22 + (i + 0.5) * (SHEET.h - 44) / 4;
    s('text', { x: 16, y: y + 3, class: 'zone' }, gGrid, L);
    s('text', { x: SHEET.w - 16, y: y + 3, class: 'zone' }, gGrid, L);
  });
  const gDims = s('g', { class: 'dims' }, gCons);
  s('path', { d: `M${BENCH.x + 26} 116V560M60 ${BENCH.y + 60}H520`, class: 'centre' }, gCons);

  // You: a simple block.
  const you = s('g', { class: 'you', transform: `translate(${YOU.x} ${YOU.y})` }, gParts);
  const yf = slabFaces(40, 40, 34);
  s('polygon', { points: yf.right, class: 'solid-r' }, you);
  s('polygon', { points: yf.left, class: 'solid-l' }, you);
  s('polygon', { points: yf.top, class: 'solid-t' }, you);
  s('text', { x: 0, y: 62, class: 'actor' }, you, 'You');
  const delivered = s('g', { class: 'delivered' }, gParts);

  // Bench (the harness) with the assembly on it.
  const bench = s('g', { transform: `translate(${BENCH.x} ${BENCH.y})` }, gParts);
  const bf = slabFaces(PLATE.w + 28, PLATE.d + 28, 14);
  const bg = s('g', { transform: 'translate(0 14)' }, bench);
  const [bx, by] = iso(-14, -14);
  bg.setAttribute('transform', `translate(${bx} ${by + 14})`);
  s('polygon', { points: bf.right, class: 'solid-r' }, bg);
  s('polygon', { points: bf.left, class: 'cut' }, bg);
  s('polygon', { points: bf.top, class: 'solid-t' }, bg);
  s('text', { x: 20, y: 150, class: 'actor' }, bench, 'Harness');
  const leaders = s('g', { class: 'leaders' }, gParts);
  const stack = s('g', { class: 'stack', transform: `translate(${BENCH.x} ${BENCH.y})` }, gParts);
  const balloons = s('g', { class: 'balloons' }, gParts);
  s('text', { x: 40, y: SHEET.h - 34, class: 'note note-l' }, gParts, 'Not to scale: plate thickness follows tokens (est., 4 characters per token), minimum 5.');

  // Model housing, drawn in section.
  const H = HOUSING;
  const hous = s('g', { class: 'housing' }, gParts);
  const walls = [
    [H.x, H.y, H.w, H.wall], [H.x, H.y + H.h - H.wall, H.w, H.wall], [H.x + H.w - H.wall, H.y, H.wall, H.h],
    [H.x, H.y, H.wall, H.mouthY - H.y], [H.x, H.mouthY + H.mouthH, H.wall, H.y + H.h - H.mouthY - H.mouthH],
  ];
  for (const [x, y, w, h] of walls) s('rect', { x, y, width: w, height: h, class: 'cut' }, hous);
  s('path', { d: `M${H.x + H.w / 2} ${H.y - 8}V${H.y + H.h + 8}`, class: 'centre' }, hous);
  s('text', { x: H.x + H.w / 2, y: H.y + H.h + 26, class: 'actor' }, hous, 'Model');
  s('text', { x: H.x + H.w / 2, y: H.y + H.h + 43, class: 'label' }, hous, 'in section A–A');
  for (const x of [H.x - 14, H.x + H.w + 14]) {
    s('path', { d: `M${x} ${H.y + H.h / 2 - 10}v20`, class: 'secline' }, hous);
    s('text', { x, y: H.y + H.h / 2 - 16, class: 'label' }, hous, 'A');
  }
  const hEmpty = s('g', { class: 'h-empty' }, hous);
  s('text', { x: H.x + H.w / 2 + 6, y: H.y + H.h / 2 - 4, class: 'h-note' }, hEmpty, 'empty between calls');
  s('text', { x: H.x + H.w / 2 + 6, y: H.y + H.h / 2 + 14, class: 'h-note h-note2' }, hEmpty, 'no state kept');
  const hLoad = s('g', { class: 'h-load' }, hous);

  // Tool housing and detail B.
  const tool = s('g', { class: 'tool', transform: `translate(${TOOL.x} ${TOOL.y})` }, gParts);
  const tf = slabFaces(84, 64, 56);
  for (const [k, c] of [['right', 'solid-r'], ['left', 'solid-l'], ['top', 'solid-t']]) s('polygon', { points: tf[k], class: c }, tool);
  const slot = slabFaces(40, 8, 0.1);
  const [sx, sy] = iso(22, 28, 56);
  s('polygon', { points: slot.top, class: 'slot', transform: `translate(${sx} ${sy})` }, tool);
  s('text', { x: 10, y: 100, class: 'actor' }, tool, 'Tool');
  s('text', { x: 10, y: 117, class: 'note mono-n' }, tool, toolName);
  const [mx, my] = iso(42, 32, 56);
  s('circle', { cx: mx, cy: my, r: 22, class: 'callout' }, tool);
  s('text', { x: mx - 30, y: my - 16, class: 'label' }, tool, 'B');
  const det = s('g', { class: 'detail' }, gParts);
  s('path', { d: `M${TOOL.x + mx + 20} ${TOOL.y + my - 6}L${DETAIL.cx - DETAIL.r + 4} ${DETAIL.cy - 18}`, class: 'leader' }, det);
  s('circle', { cx: DETAIL.cx, cy: DETAIL.cy, r: DETAIL.r, class: 'det-ring' }, det);
  const detIn = s('g', { 'clip-path': 'url(#c-detail)' }, det);
  s('text', { x: DETAIL.cx, y: DETAIL.cy + DETAIL.r + 20, class: 'label' }, det, 'Detail B, scale 3 : 1');
  const detClosed = s('text', { x: DETAIL.cx, y: DETAIL.cy + 4, class: 'note det-idle' }, gParts, 'Detail B opens when the tool runs');

  const fx = s('g', { class: 'fx' }, gParts);

  function plateNode(pl, parent, opts = {}) {
    const g = s('g', { class: `plate k-${pl.kind}`, 'data-plate': pl.id, 'data-item': pl.item }, parent);
    const f = slabFaces(PLATE.w, PLATE.d, pl.t);
    s('polygon', { points: f.right, class: 'f-r' }, g);
    s('polygon', { points: f.left, class: 'f-l' }, g);
    s('polygon', { points: f.top, class: 'f-t' }, g);
    if (pl.kind === 'error') s('path', { d: breakLine(pl.t), class: 'break' }, g);
    if (opts.label !== false) {
      const [lx, ly] = iso(PLATE.w, 0, pl.t / 2);
      const err = pl.kind === 'error' && notes[pl.id];
      const t = s('text', { x: lx + 14, y: ly + 4, class: err ? 'pl-label pl-err' : 'pl-label' }, g);
      s('tspan', {}, t, (err ? notes[pl.id] : pl.label) + ' · ' + fmtInt(pl.tokens));
    }
    return g;
  }

  function balloonNode(pl) {
    const g = s('g', { class: `balloon k-${pl.kind}`, 'data-item': pl.item }, balloons);
    s('circle', { r: 10 }, g);
    s('text', { y: 4 }, g, String(pl.item));
    s('path', { d: MARK[pl.kind] || MARK.transport, class: 'b-mark', transform: 'translate(-19 0)' }, g);
    return g;
  }

  function loadNode(load, blocks, parent) {
    const g = s('g', {}, parent);
    let y = H.y + H.h - H.wall;
    for (const b of blocks) {
      const h = Math.max(2.5, b.tokens * PLATE.k * 0.42);
      y -= h;
      s('rect', { x: H.x + H.wall + 28, y, width: H.w - 2 * H.wall - 56, height: h, class: `bar k-${b.kind}` }, g);
    }
    s('text', { x: H.x + H.w / 2 + 2, y: y - 10, class: 'h-note' }, g, load.label);
    return g;
  }

  function detailNode(d, parent) {
    const g = s('g', {}, parent);
    const { cx, cy } = DETAIL;
    s('rect', { x: cx - 90, y: cy - 30, width: 66, height: 60, class: 'cut' }, g);
    s('rect', { x: cx + 24, y: cy - 30, width: 66, height: 60, class: 'cut' }, g);
    s('path', { d: `M${cx} ${cy - 84}V${cy + 84}`, class: 'centre' }, g);
    const call = s('g', { class: 'k-tool-call tag', transform: `translate(${cx} ${cy - 44})` }, g);
    s('path', { d: 'M-18 -9h36v18h-36z', class: 'f-t' }, call);
    s('path', { d: MARK['tool-call'], class: 'b-mark' }, call);
    s('text', { x: 0, y: -15, class: 'note mono-n' }, call, d.call);
    if (d.block) {
      const t = Math.max(8, d.block.tokens * PLATE.k * 1.3);
      const out = s('g', { class: `k-${d.block.kind} tag`, transform: `translate(${cx} ${cy + 42})` }, g);
      s('rect', { x: -22, y: -t / 2, width: 44, height: t, class: 'f-l' }, out);
      if (d.block.kind === 'error') s('path', { d: `M-28 ${-t / 2 - 3}l20 ${t / 2 + 1}l-8 4l40 ${t / 2}`, class: 'break' }, out);
      const note = d.block.kind === 'error' && notes[d.block.id] ? notes[d.block.id].split(':')[0] : d.block.label;
      s('text', { x: 0, y: t / 2 + 15, class: 'h-note' }, out, note + ' · ' + fmtInt(d.block.tokens));
      s('path', { d: `M0 -${t / 2 + 2}V-52`, class: 'leader' }, out);
    }
    return g;
  }

  function tag(kind, label, parent) {
    const g = s('g', { class: `k-${kind} tag traveller` }, parent);
    const w = 16 + label.length * 6.4;
    s('rect', { x: -w / 2, y: -10, width: w, height: 20, class: 'f-t' }, g);
    s('path', { d: MARK[kind] || MARK.transport, class: 'b-mark', transform: `translate(${-w / 2 + 9} 0)` }, g);
    s('text', { x: 6, y: 4, class: 'tag-t' }, g, label);
    return g;
  }

  function play(node, frames, o) {
    const a = node.animate(frames, { fill: 'backwards', easing: EASE, ...o });
    anims.push(a);
    return a;
  }

  function cancelAll() {
    for (const a of anims) a.cancel();
    anims = [];
    fx.replaceChildren();
  }

  // The viewport: the whole sheet on wide screens, a portrait window that pans on narrow ones.
  function frame(snap) {
    const nar = narrow.matches;
    svg.setAttribute('viewBox', nar ? `0 0 ${NARROW_VIEW.w} ${NARROW_VIEW.h}` : `0 0 ${SHEET.w} ${SHEET.h}`);
    svg.classList.toggle('is-narrow', nar);
    const cam = camera(snap, 0, nar);
    setCamera(cam);
    return cam;
  }
  const onNarrow = () => { if (last) { cancelAll(); lastCam = frame(last); } };
  narrow.addEventListener('change', onNarrow);

  function setCamera(c) {
    for (const g of [gGrid, gCons, gParts]) g.style.transform = camT(c);
  }

  // ---- final state ------------------------------------------------------------------
  function draw(snap) {
    const blocks = snap.window.blocks;
    const lay = layoutPlates(blocks, exploded);
    const fresh = newBlockIds(snap);
    stack.replaceChildren();
    balloons.replaceChildren();
    leaders.replaceChildren();
    for (const pl of lay.plates) {
      const g = plateNode(pl, stack);
      g.style.transform = `translate(0px, ${-pl.z}px)`;
      if (fresh.has(pl.id)) g.dataset.new = '';
      const b = balloonNode(pl);
      const by = exploded ? pl.balloon.e : pl.balloon.c;
      b.style.transform = `translate(${pl.balloon.x}px, ${by}px)`;
      const [ax, ay] = exploded ? pl.attach.e : pl.attach.c;
      s('path', { d: `M${pl.balloon.x + 10} ${by}L${ax} ${ay}`, class: 'leader', 'data-item': pl.item }, leaders);
      s('circle', { cx: ax, cy: ay, r: 1.8, class: 'dot', 'data-item': pl.item }, leaders);
    }
    svg.classList.toggle('is-exploded', exploded);

    // Dimension lines, one per request so far; older ones stay as faint construction lines.
    gDims.replaceChildren();
    const reqs = requests(snap);
    reqs.forEach((r, i) => {
      const d = dimension(r.n);
      const g = s('g', { class: i === reqs.length - 1 ? 'dim dim-now' : 'dim dim-old', 'data-dim': r.eventId }, gDims);
      s('path', { d: `M${d.x1} ${d.y - 6}V${d.y + 4}M${d.x2} ${d.y - 6}V${d.y + 4}`, class: 'ext' }, g);
      s('path', { d: `M${d.x1 + 7} ${d.y}H${d.tx - 22}M${d.tx + 22} ${d.y}H${d.x2 - 7}`, class: 'dl' }, g);
      s('path', { d: `M${d.x1} ${d.y}l7 -2.6v5.2zM${d.x2} ${d.y}l-7 -2.6v5.2z`, class: 'arrow' }, g);
      s('text', { x: d.tx, y: d.y + 4, class: 'dim-t' }, g, fmtInt(r.tokens));
    });
    if (reqs.length) s('text', { x: dimension(reqs.length - 1).x1, y: dimension(reqs.length - 1).y - 12, class: 'note note-l' }, gDims, 'Requests to the model, tokens est.');

    // Housing: a copy of the window while a request is out, else empty.
    const load = housingLoad(snap);
    hLoad.replaceChildren();
    if (load) loadNode(load, blocks, hLoad);
    hEmpty.style.display = load ? 'none' : '';

    // Detail B: open on the step the tool runs.
    const dv = detailView(snap);
    detIn.replaceChildren();
    det.style.display = dv ? '' : 'none';
    detClosed.style.display = dv ? 'none' : '';
    if (dv) detailNode(dv, detIn);

    // Delivered: a leader from the last plate to You once the answer is handed over.
    delivered.replaceChildren();
    const dl = snap.sequence.messages.filter(m => m.to === 'user').pop();
    if (dl) {
      const [tx, ty] = stackTop(lay.height);
      s('path', { d: `M${tx - 40} ${ty}Q${(tx + YOU.x) / 2} ${ty - 70} ${YOU.x + 26} ${YOU.y - 34}`, class: 'leader deliver' }, delivered);
      const t = tag(dl.kind, dl.label, delivered);
      t.classList.remove('traveller');
      t.setAttribute('transform', `translate(${YOU.x + 20} ${YOU.y - 78})`);
    }

    // Parts list and title block.
    tbody.innerHTML = lay.plates.map(pl => {
      const err = pl.kind === 'error' && notes[pl.id] ? `<span class="err-note">${esc(notes[pl.id])}</span>` : '';
      return `<tr data-item="${pl.item}" data-plate="${pl.id}"${fresh.has(pl.id) ? ' data-new' : ''}>` +
        `<td><span class="ball">${pl.item}</span></td><td>${esc(pl.label)}${err}</td>` +
        `<td class="kind k-${pl.kind}">${markSvg(pl.kind)} ${kindWord(pl.kind)}</td>` +
        `<td class="num" title="added at step ${addedAt(snap, pl.id)}">${fmtInt(pl.tokens)}</td></tr>`;
    }).join('');
    total.textContent = fmtInt(snap.window.total);
    tb('sheet').textContent = `Step ${snap.index + 1} of ${run.steps.length}`;
    tb('rev').innerHTML = snap.changed.length
      ? snap.changed.map(c => `<span>${esc(c.replace('→', 'to'))}</span>`).join('')
      : '<span class="muted">no change to the window</span>';
    const st = stamps(run, snap.index);
    tb('stamp').innerHTML = [st.stop, st.end].filter(Boolean).map((t, i) => `<span class="stamp${i ? ' stamp-end' : ''}">${esc(t)}</span>`).join('') || '<span class="muted">none yet</span>';
    svg.querySelector('title').textContent =
      `Drawing of the context window at step ${snap.index + 1}: ${blocks.length} plates, ${fmtInt(snap.window.total)} tokens est. The parts list beside it holds the same data as text.`;
    el.dataset.step = String(snap.index + 1);
    el.dataset.plates = String(blocks.length);
    return lay;
  }

  // ---- motion -----------------------------------------------------------------------
  function animateStep(prev, snap, lay, speed, ghosts) {
    const k = 1 / (speed || 1);
    // Exit: what the previous step showed and this one does not.
    for (const g of ghosts) {
      fx.appendChild(g);
      const a = play(g, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 * k, fill: 'forwards', easing: 'ease-in' });
      a.onfinish = () => g.remove();
    }
    let t = (ghosts.length ? 260 : 80) * k;
    const reqs = requests(snap);
    const byId = new Map(lay.plates.map(p => [p.id, p]));
    for (const m of stepMessages(snap)) {
      const block = byId.get(m.eventId);
      if (m.to === 'model') {
        t = sendMotion(m, snap, lay, t, k, reqs);
      } else if (block && m.to === 'harness') {
        const node = stack.querySelector(`[data-plate="${m.eventId}"]`);
        const [fx0, fy0] = actorPoint(m.from, 0);
        const [sx0, sy0] = stackTop(block.z + block.t);
        const dx = fx0 - sx0;
        const dy = fy0 - sy0;
        play(node, [
          { transform: `translate(${dx}px, ${dy - block.z}px) scale(0.6)`, opacity: 0 },
          { transform: `translate(${dx * 0.8}px, ${dy * 0.8 - block.z}px) scale(0.68)`, opacity: 1, offset: 0.15 },
          { transform: `translate(0px, ${-block.z}px)`, opacity: 1 },
        ], { duration: 680 * k, delay: t });
        const tail = t + 560 * k;
        for (const sel of [`.balloon[data-item="${block.item}"]`, `.leaders [data-item="${block.item}"]`, `tr[data-item="${block.item}"]`]) {
          for (const n of el.querySelectorAll(sel)) play(n, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 * k, delay: tail });
        }
        const row = tbody.querySelector(`tr[data-item="${block.item}"]`);
        if (row) play(row, [{ backgroundColor: 'var(--mark)' }, { backgroundColor: 'transparent' }], { duration: 900 * k, delay: tail + 200 * k, easing: 'ease-out', fill: 'none' });
        t += 600 * k;
      } else {
        // A message that appends no plate: the tool call into the tool, or the answer to you.
        if (m.to === 'tool') {
          play(det, [{ opacity: 0, transform: 'scale(0.2)' }, { opacity: 1, transform: 'none' }], { duration: 520 * k, delay: t });
        }
        const g = tag(m.kind, m.label, fx);
        const a = actorPoint(m.from, lay.height);
        const b = m.to === 'user' ? [YOU.x + 20, YOU.y - 78] : actorPoint(m.to, lay.height);
        const an = play(g, [
          { transform: `translate(${a[0]}px, ${a[1]}px)`, opacity: 0 },
          { transform: `translate(${a[0]}px, ${a[1]}px)`, opacity: 1, offset: 0.1 },
          { transform: `translate(${b[0]}px, ${b[1]}px)`, opacity: m.to === 'user' ? 1 : 0 },
        ], { duration: 650 * k, delay: t, fill: 'both' });
        an.onfinish = () => g.remove();
        if (m.to === 'user') {
          for (const n of delivered.children) play(n, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 * k, delay: t + 600 * k });
        }
        t += 620 * k;
      }
    }
  }

  // Step 5 grammar: explode to show the plates, collapse, then travel along the dimension
  // line into the housing. The first request only travels.
  function sendMotion(m, snap, lay, t, k, reqs) {
    const idx = reqs.findIndex(r => r.eventId === m.eventId);
    if (idx > 0 && !exploded) {
      const dur = 1300 * k;
      for (const pl of lay.plates) {
        const n = stack.querySelector(`[data-plate="${pl.id}"]`);
        const up = `translate(0px, ${-pl.ze}px)`;
        const dn = `translate(0px, ${-pl.zc}px)`;
        play(n, [{ transform: dn }, { transform: up, offset: 0.35 }, { transform: up, offset: 0.68 }, { transform: dn }], { duration: dur, delay: t, easing: 'ease-in-out' });
        const lab = n.querySelector('.pl-label');
        if (lab && !lab.classList.contains('pl-err')) play(lab, [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 1, offset: 0.68 }, { opacity: 0 }], { duration: dur, delay: t });
        const b = balloons.querySelector(`[data-item="${pl.item}"]`);
        const bc = `translate(${pl.balloon.x}px, ${pl.balloon.c}px)`;
        const be = `translate(${pl.balloon.x}px, ${pl.balloon.e}px)`;
        play(b, [{ transform: bc }, { transform: be, offset: 0.35 }, { transform: be, offset: 0.68 }, { transform: bc }], { duration: dur, delay: t, easing: 'ease-in-out' });
      }
      for (const n of leaders.children) play(n, [{ opacity: 1 }, { opacity: 0, offset: 0.08 }, { opacity: 0, offset: 0.92 }, { opacity: 1 }], { duration: dur, delay: t });
      t += dur;
    }
    // The collapsed copy travels; the dimension line draws in; the housing loads on arrival.
    const copy = stack.cloneNode(true);
    copy.removeAttribute('class');
    for (const n of copy.querySelectorAll('[data-plate]')) {
      n.removeAttribute('data-plate');
      n.removeAttribute('data-new');
      const pl = lay.plates.find(p => String(p.item) === n.dataset.item);
      n.style.transform = `translate(0px, ${-pl.zc}px)`;
    }
    for (const n of copy.querySelectorAll('.pl-label')) n.remove();
    const wrap = s('g', {}, fx);
    wrap.appendChild(copy);
    const [cx, cy] = stackTop(lay.plates.length ? lay.plates[lay.plates.length - 1].zc / 2 : 0);
    const mx = H.x + H.w / 2 - cx;
    const my = H.mouthY + H.mouthH / 2 - cy;
    wrap.style.transformOrigin = `${cx}px ${cy}px`;
    const a = play(wrap, [
      { transform: 'none', opacity: 1 },
      { transform: `translate(${mx * 0.3}px, ${my}px) scale(0.42)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${mx}px, ${my}px) scale(0.3)`, opacity: 0 },
    ], { duration: 720 * k, delay: t, fill: 'both' });
    a.onfinish = () => wrap.remove();
    const dim = gDims.querySelector(`[data-dim="${m.eventId}"]`);
    if (dim) {
      dim.style.transformBox = 'fill-box';
      dim.style.transformOrigin = 'left center';
      play(dim, [{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600 * k, delay: t + 80 * k });
    }
    if (hLoad.firstChild) play(hLoad, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 * k, delay: t + 640 * k });
    return t + 700 * k;
  }

  function animateCamera(from, to, k) {
    const frames = [{ transform: camT(from) }, { transform: camT(to) }];
    // Parallax: the grid and the construction lines lag the parts a little.
    play(gParts, frames, { duration: 650 * k });
    play(gCons, frames, { duration: 650 * k * 1.08 });
    play(gGrid, frames, { duration: 650 * k * 1.18 });
  }

  function ghostsFor(prev, snap) {
    const out = [];
    const was = prev && housingLoad(prev);
    const now = housingLoad(snap);
    if (was && hLoad.firstChild && (!now || now.eventId !== was.eventId)) out.push(hLoad.firstChild.cloneNode(true));
    if (prev && detailView(prev) && det.style.display !== 'none') {
      const c = det.cloneNode(true);
      c.removeAttribute('class');
      out.push(c);
    }
    return out;
  }

  // Hover a balloon, plate or parts-list row: light all three.
  function hot(item) {
    for (const n of el.querySelectorAll('[data-hot]')) n.removeAttribute('data-hot');
    if (item) for (const n of el.querySelectorAll(`[data-item="${item}"]`)) n.setAttribute('data-hot', '');
  }
  const onOver = e => { const n = e.target.closest && e.target.closest('[data-item]'); hot(n ? n.dataset.item : null); };
  const onOut = () => hot(null);
  el.addEventListener('pointerover', onOver);
  el.addEventListener('pointerleave', onOut);

  return {
    apply(prev, snap, { animate = false, speed = 1, reduced = false } = {}) {
      const ghosts = animate && !reduced ? ghostsFor(prev, snap) : [];
      cancelAll();
      const lay = draw(snap);
      const cam = frame(snap);
      last = snap;
      if (animate && !reduced) {
        const k = 1 / (speed || 1);
        if (lastCam && (lastCam.s !== cam.s || lastCam.tx !== cam.tx || lastCam.ty !== cam.ty)) animateCamera(lastCam, cam, k);
        animateStep(prev, snap, lay, speed, ghosts);
      }
      lastCam = cam;
    },
    // Explode or collapse by hand (button or E). Same rule: final state first.
    setExploded(on, { reduced = false } = {}) {
      if (!last || on === exploded) return;
      cancelAll();
      exploded = on;
      const lay = draw(last);
      if (reduced) return;
      for (const pl of lay.plates) {
        const n = stack.querySelector(`[data-plate="${pl.id}"]`);
        const from = on ? pl.zc : pl.ze;
        play(n, [{ transform: `translate(0px, ${-from}px)` }, { transform: `translate(0px, ${-pl.z}px)` }], { duration: 480, delay: (on ? pl.item : lay.plates.length - pl.item) * 18 });
        const b = balloons.querySelector(`[data-item="${pl.item}"]`);
        play(b, [{ transform: `translate(${pl.balloon.x}px, ${on ? pl.balloon.c : pl.balloon.e}px)` }, { transform: b.style.transform }], { duration: 480 });
      }
      play(leaders, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 360 });
    },
    get exploded() { return exploded; },
    destroy() {
      cancelAll();
      el.removeEventListener('pointerover', onOver);
      el.removeEventListener('pointerleave', onOut);
      narrow.removeEventListener('change', onNarrow);
      el.replaceChildren();
      el.classList.remove('sheet');
    },
  };
}
