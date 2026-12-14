// The Machine Room renderer. createRoom(host, run) returns { apply, destroy, resize }.
// apply(prev, snap, {animate, speed, reduced}): cancel running animations, set the
// final scene for snap synchronously, then (only if animate) play the step's trips.

import { el, pts, iso, boxFaces, drawBox, yFace, xFace, floorRect, markPath, KIND_WORD } from './iso.js';
import {
  GEO, stackLayout, stackHeight, indexEvents, stationState, errorText, stepActors,
  actorBoxes, frameFor, spreadLabels, route, routeOffsets, tokenPieces,
} from './room.layout.js';
import { eventActors } from './course-core/run.js';
import { fmtInt } from './course-core/format.js';

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const CAM_EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';

function text(parent, x, y, str, cls, attrs = {}) {
  const t = el('text', { x: x.toFixed(1), y: y.toFixed(1), class: cls, ...attrs }, parent);
  t.textContent = str;
  return t;
}

function mark(parent, kind, x, y, r = 4.5) {
  return el('path', { d: markPath(kind, x, y, r), class: 'mark k-' + kind, 'fill-rule': 'evenodd' }, parent);
}

// Static furniture, shared by the lesson stage and the home page's idle room.
export function buildRoom(svg) {
  const cam = el('g', { class: 'cam' }, svg);
  const L = {};
  for (const n of ['floor', 'booth', 'plaque', 'signal', 'desk', 'bench', 'cabinet', 'travel', 'labels']) {
    L[n] = el('g', { class: 'layer-' + n }, cam);
  }
  const G = GEO;
  drawBox(L.floor, G.floor, { cls: 'floor', shadow: false });
  const grid = el('g', { class: 'grid' }, L.floor);
  for (let x = 1; x < G.floor.w; x++) el('polyline', { points: pts([iso(x, G.floor.y), iso(x, G.floor.y + G.floor.d)]) }, grid);
  for (let y = Math.ceil(G.floor.y); y < G.floor.y + G.floor.d; y++) el('polyline', { points: pts([iso(0, y), iso(G.floor.w, y)]) }, grid);
  for (const [x0, y0, x1, y1] of G.tracks) {
    el('polygon', { class: 'track', points: pts(floorRect(x0, y0, x1, y1)) }, L.floor);
    const wall = x1 - x0 < y1 - y0 ? floorRect(x0, y0, x0 + 0.14, y1) : floorRect(x0, y0, x1, y0 + 0.14);
    el('polygon', { class: 'track-wall', points: pts(wall) }, L.floor);
  }
  for (const w of G.walls) drawBox(L.floor, w, { cls: 'wall' });

  // Model booth: a sealed volume with an intake slot and a status panel.
  drawBox(L.booth, G.booth, { cls: 'booth' });
  const by = G.booth.y + G.booth.d;
  el('polygon', { class: 'slot', points: pts(yFace(G.boothX - 0.7, G.boothX + 0.7, by, 0, 1.1)) }, L.booth);
  // Desk, with a lit screen in the user's colour.
  drawBox(L.desk, G.desk, { cls: 'desk' });
  drawBox(L.desk, G.monitor, { cls: 'monitor', shadow: false });
  el('polygon', { class: 'panel lit k-user', points: pts(xFace(G.monitor.x + G.monitor.w, G.monitor.y + 0.15, G.monitor.y + G.monitor.d - 0.15, G.monitor.z + 0.15, G.monitor.z + G.monitor.h - 0.12)) }, L.desk);
  // Workbench and its tray.
  drawBox(L.bench, G.bench, { cls: 'bench' });
  drawBox(L.bench, G.tray, { cls: 'tray', shadow: false });
  // Tool cabinet with drawer fronts.
  drawBox(L.cabinet, G.cabinet, { cls: 'cabinet' });
  const cy = G.cabinet.y + G.cabinet.d;
  const [dx0, dx1] = G.drawerX;
  for (const [z0, z1] of G.drawers) {
    el('polygon', { class: 'drawer-front', points: pts(yFace(dx0, dx1, cy, z0, z1)) }, L.cabinet);
    el('polygon', { class: 'handle', points: pts(yFace((dx0 + dx1) / 2 - 0.3, (dx0 + dx1) / 2 + 0.3, cy, z0 + 0.25, z1 - 0.25)) }, L.cabinet);
  }
  // Signal post by the booth track.
  drawBox(L.signal, G.post, { cls: 'post' });

  // Station names: upright, on the floor or above the volume.
  const names = [
    ['You', iso(2.5, 8.5, 3.7)],
    ['Harness', iso(8.8, 12.1, 0)],
    ['Model', iso(G.boothX, 1.9, G.booth.h + 0.9)],
    ['Tool', iso(19.8, 11.7, G.cabinet.h + 0.8)],
  ];
  for (const [n, p] of names) text(L.labels, p[0], p[1], n, 'st-name', { 'text-anchor': 'middle' });
  return { cam, L };
}

export function createRoom(host, run) {
  const svg = el('svg', { class: 'room', role: 'img' }, null);
  host.appendChild(svg);
  const { cam, L } = buildRoom(svg);
  const bySeq = indexEvents(run);
  const dyn = {};
  for (const n of ['booth', 'plaque', 'signal', 'desk', 'bench', 'cabinet']) dyn[n] = el('g', { class: 'dyn' }, L[n]);
  let anims = [];
  let camNow = null;
  let last = null;
  let vw = 0, vh = 0;

  function measure() {
    vw = Math.max(200, host.clientWidth);
    vh = Math.max(200, host.clientHeight);
    svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
  }

  function clear(g) { while (g.firstChild) g.removeChild(g.firstChild); }

  function play(node, frames, opts) {
    const a = node.animate(frames, { easing: EASE, fill: 'backwards', ...opts });
    anims.push(a);
    return a;
  }

  // ---------- final state ----------

  function drawStack(blocks, snap) {
    const S = GEO.stack;
    const tiles = stackLayout(blocks);
    const g = dyn.bench;
    const nodes = {};
    const inv = 1 / (camNow ? camNow.s : 1);
    const newUser = snap.events.find(e => e.type === 'user.message');
    for (const t of tiles) {
      const b = { x: S.x, y: S.y, z: S.z + t.z, w: S.w, d: S.d, h: t.h - 0.035 };
      const tg = el('g', { class: 'tile k-' + t.kind, 'data-win-block': t.id, 'data-kind': t.kind }, g);
      const inner = el('g', {}, tg);
      const f = boxFaces(b);
      const notch = t.kind === 'error';
      const left = notch
        ? [f.left[0], iso(b.x + b.w - 0.45, b.y + b.d, b.z + b.h), iso(b.x + b.w, b.y + b.d, b.z + b.h - Math.min(0.2, b.h * 0.6)), f.left[2], f.left[3]]
        : f.left;
      el('polygon', { class: 'f-left', points: pts(left) }, inner);
      el('polygon', { class: 'f-right', points: pts(f.right) }, inner);
      el('polygon', { class: 'f-top', points: pts(notch ? [f.top[0], f.top[1], iso(b.x + b.w, b.y + b.d - 0.4, b.z + b.h), iso(b.x + b.w - 0.45, b.y + b.d, b.z + b.h), f.top[3]] : f.top) }, inner);
      const band = Math.min(0.12, b.h * 0.45);
      el('polygon', { class: 'rband', points: pts(yFace(b.x, notch ? b.x + b.w - 0.5 : b.x + b.w, b.y + b.d, b.z + b.h - band, b.z + b.h)) }, inner);
      el('polygon', { class: 'rband', points: pts(xFace(b.x + b.w, b.y, b.y + b.d, b.z + b.h - band, b.z + b.h)) }, inner);
      el('polygon', { class: 'sil', points: pts(f.outline) }, inner);
      nodes[t.id] = { g: tg, inner, t, b };
    }
    // Labels to the right of the stack, spread so they never collide.
    const fs = 12.5 * inv;
    const anchors = tiles.map(t => iso(S.x + S.w, S.y, S.z + t.z + t.h / 2));
    const noteAt = newUser ? tiles.findIndex(t => t.id === 'e' + newUser.seq) : -1;
    const noteLines = vw < 560 ? 3 : 1;
    const ys = spreadLabels(anchors.map(a => a[1]), fs * 1.45, tiles.map((_, i) => (noteAt >= 0 && i === noteAt ? fs * 1.3 * noteLines : 0)));
    const lx = iso(S.x + S.w, S.y, 0)[0] + 26 * inv;
    tiles.forEach((t, i) => {
      const lg = el('g', { class: 'tile-label k-' + t.kind, 'data-win-label': t.id }, g);
      el('polyline', { class: 'leader', points: pts([[anchors[i][0] + 2 * inv, anchors[i][1]], [lx - 9 * inv, ys[i]]]) }, lg);
      mark(lg, t.kind, lx - 2 * inv, ys[i] - fs * 0.32, 4 * inv);
      const blk = blocks[i];
      const compact = vw < 560;
      let words = (compact ? '' : t.label + ' ') + fmtInt(t.tokens);
      if (t.kind === 'error') {
        const hit = bySeq.get(Number(t.id.slice(1)));
        words += ' · ' + errorText(hit && hit.event);
      }
      text(lg, lx + 6 * inv, ys[i], words, 'tl');
      if (newUser && blk.id === 'e' + newUser.seq) {
        const lines = compact ? ['estimate,', '4 characters', 'per token'] : ['estimate, 4 characters per token'];
        lines.forEach((ln, k) => text(lg, lx + 6 * inv, ys[i] + fs * 1.3 * (k + 1), ln, 'tl tl-note'));
      }
      nodes[t.id].label = lg;
    });
    return nodes;
  }

  function drawBooth(st) {
    const g = dyn.booth;
    const B = GEO.booth;
    const by = B.y + B.d;
    const holding = st.booth.state === 'holding';
    const bg = el('g', { 'data-booth': st.booth.state, 'data-msg': holding ? st.booth.eventId : null }, g);
    const panel = el('polygon', { class: 'panel ' + (holding ? 'lit k-model' : 'off'), points: pts(yFace(B.x + 0.5, B.x + B.w - 0.5, by, 3.6, 4.6)) }, bg);
    // The port on the dark side: the window the model holds, as lit strips, or dark.
    const port = el('g', { class: 'port' }, bg);
    el('polygon', { class: 'port-glass ' + (holding ? 'on' : 'off'), points: pts(xFace(B.x + B.w, B.y + 0.5, B.y + B.d - 0.3, 1.4, 4.4)) }, port);
    if (holding) {
      const req = st.requests[st.requests.length - 1];
      const total = req.height || 1;
      let z = 1.55;
      const span = 2.7;
      for (const blk of stackLayout(req.blocks)) {
        const h = (blk.h / total) * span;
        el('polygon', { class: 'strip k-' + blk.kind, points: pts(xFace(B.x + B.w, B.y + 0.75, B.y + B.d - 0.55, z, z + Math.max(0.05, h - 0.06))) }, port);
        z += h;
      }
    }
    // Status above the booth, under its name, so the front stays clear for the signal.
    const c = iso(GEO.boothX, 1.9, B.h + 0.9);
    const words = holding ? 'holding ' + fmtInt(st.booth.tokens) + ' tokens' : 'empty, keeps nothing';
    text(bg, c[0], c[1] - 20 / camNow.s, words, 'face-t', { 'text-anchor': 'middle' });
    return { panel, port };
  }

  function drawPlaque(st) {
    const g = dyn.plaque;
    const P = GEO.plaque;
    const n = st.requests.length;
    const nodes = [];
    st.requests.forEach((r, i) => {
      const latest = i === n - 1;
      const b = { x: P.x, y: P.y + i * P.step, z: 0, w: P.w, d: P.d, h: Math.max(0.1, r.height * P.k) };
      const rg = el('g', { class: 'req ' + (latest ? 'req-now' : 'ghost'), 'data-msg': r.eventId, 'data-req': r.tokens }, g);
      if (latest) drawBox(rg, b, { shadow: true });
      else el('polygon', { class: 'ghost-sil', points: pts(boxFaces(b).outline) }, rg);
      const p = iso(b.x + b.w + 0.25, b.y + b.d / 2, 0);
      text(rg, p[0], p[1] + 12 / camNow.s, fmtInt(r.tokens), 'num', { 'text-anchor': 'start' });
      nodes.push(rg);
    });
    if (n) {
      const p = iso(P.x + 1.4, P.y - 0.6, 0);
      text(g, p[0], p[1], 'requests, tokens est.', 'note', { 'text-anchor': 'end' });
    }
    return nodes;
  }

  function drawSignal(st) {
    const g = dyn.signal;
    const P = GEO.post;
    const s = el('g', { class: 'sig sig-' + st.signal.state, 'data-signal': st.signal.state, 'data-msg': st.signal.eventId }, g);
    const plate = { x: P.x - 0.55, y: P.y + 0.05, z: P.h, w: 1.4, d: 0.2, h: 0.75 };
    const inner = el('g', { class: 'sig-inner' }, s);
    drawBox(inner, plate, { shadow: false });
    el('polygon', { class: 'panel lit ' + (st.signal.state === 'stop' ? 'k-model' : 'k-toolcall'), points: pts(yFace(plate.x + 0.12, plate.x + plate.w - 0.12, plate.y + plate.d, plate.z + 0.12, plate.z + plate.h - 0.12)) }, inner);
    const inv = 1 / camNow.s;
    const c0 = iso(P.x + 0.15, P.y + 0.15, plate.z + plate.h + 0.25);
    const c = [c0[0] - 20 * inv, c0[1] - 4 * inv];
    const word = st.signal.state;
    const mx = c[0], my = c[1] - 6.5 * inv, r = 5 * inv;
    const d = word === 'stop'
      ? `M${(mx - r).toFixed(1)},${(my - r).toFixed(1)}h${(2 * r).toFixed(1)}v${(2 * r).toFixed(1)}h${(-2 * r).toFixed(1)}Z`
      : `M${(mx + r).toFixed(1)},${my.toFixed(1)}A${r.toFixed(1)},${r.toFixed(1)} 0 1 1 ${(mx + r * 0.5).toFixed(1)},${(my - r * 0.87).toFixed(1)}M${(mx + r * 0.5).toFixed(1)},${(my - r * 1.6).toFixed(1)}L${(mx + r * 0.5).toFixed(1)},${(my - r * 0.87).toFixed(1)}L${(mx - r * 0.2).toFixed(1)},${(my - r * 0.6).toFixed(1)}`;
    el('path', { class: 'sig-mark ' + word, d, 'aria-hidden': 'true' }, inner);
    text(inner, mx + 9 * inv, c[1], word, 'sig-word');
    return inner;
  }

  function drawCabinet(st) {
    const g = dyn.cabinet;
    if (!st.drawer) return null;
    const [z0, z1] = GEO.drawers[st.drawer.slot];
    const cy = GEO.cabinet.y + GEO.cabinet.d;
    const dg = el('g', { class: 'drawer-open', 'data-drawer-open': st.drawer.eventId, 'data-msg': st.drawer.eventId }, g);
    const inner = el('g', {}, dg);
    const [dx0, dx1] = GEO.drawerX;
    const box = { x: dx0, y: cy, z: z0, w: dx1 - dx0, d: 1.0, h: z1 - z0 };
    drawBox(inner, box, { shadow: false });
    if (st.drawer.resultKind) {
      el('polygon', { class: 'panel lit k-' + st.drawer.resultKind, points: pts(yFace(dx0 + 0.25, dx1 - 0.25, cy + 1.0, z0 + 0.16, z1 - 0.16)) }, inner);
    }
    const p = iso((dx0 + dx1) / 2, cy + 1.9, 0);
    text(dg, p[0], p[1] + 14 / camNow.s, st.drawer.text, 'code-t', { 'text-anchor': 'middle' });
    return { dg, inner, box };
  }

  function drawDesk(st) {
    const g = dyn.desk;
    if (!st.desk) return null;
    const c = { x: 1.9, y: 7.9, z: GEO.desk.h, w: 1.5, d: 1.1, h: 0.16 };
    const dg = el('g', { class: 'card k-model', 'data-msg': st.desk.eventId }, g);
    const inner = el('g', {}, dg);
    cardShape(inner, c, 'model');
    const p = iso(2.65, 8.45, GEO.desk.h + 1.0);
    text(dg, p[0], p[1], st.desk.label, 'card-t', { 'text-anchor': 'middle' });
    return inner;
  }

  function drawRunLog(st) {
    const g = dyn.bench;
    const B = GEO.bench;
    const yy = B.y + B.d;
    const pg = el('g', { class: 'runlog ' + (st.runEnd ? 'done' : 'open'), 'data-runlog': st.runEnd ? 'end' : 'open' }, g);
    el('polygon', { class: 'plate', points: pts(yFace(10.6, 13.6, yy, 0.25, 1.05)) }, pg);
    const c = iso(12.1, yy, 0.65);
    return text(pg, c[0], c[1] + 5 / camNow.s, st.runEnd ? st.runEnd.text : 'run log', 'plate-t', { 'text-anchor': 'middle' });
  }

  // A card: a thin slab whose edges carry the role colour; error cards lose a corner.
  function cardShape(parent, c, kind) {
    const f = boxFaces(c);
    el('polygon', { class: 'f-left edge k-' + kind, points: pts(f.left) }, parent);
    el('polygon', { class: 'f-right edge k-' + kind, points: pts(f.right) }, parent);
    const top = kind === 'error'
      ? [f.top[0], f.top[1], iso(c.x + c.w, c.y + c.d - 0.35, c.z + c.h), iso(c.x + c.w - 0.35, c.y + c.d, c.z + c.h), f.top[3]]
      : f.top;
    el('polygon', { class: 'f-top', points: pts(top) }, parent);
    const mid = iso(c.x + c.w / 2, c.y + c.d / 2, c.z + c.h);
    mark(parent, kind, mid[0], mid[1], 4);
  }

  // ---------- camera ----------

  function camFor(snap) {
    const actors = stepActors(snap.events, eventActors);
    if (snap.events.some(e => e.type === 'run.end')) actors.add('harness');
    const boxes = actorBoxes(stackHeight(snap.window.blocks) + GEO.stack.z, stationState(run, snap, bySeq).requests.length);
    const narrow = vw < 560;
    return frameFor(actors, boxes, vw, vh, { pad: narrow ? 16 : 30, minWidth: narrow ? 300 : 420, maxScale: narrow ? 1.25 : 1.55 });
  }

  function camCss(c) {
    return `translate(${c.tx.toFixed(1)}px, ${c.ty.toFixed(1)}px) scale(${c.s.toFixed(4)})`;
  }

  // Keep every label inside the framed area, measured at the final camera: a label the
  // frame cuts is nudged back in when at least 30% of it shows, and hidden otherwise.
  function fitLabels() {
    const s = camNow.s, m = 4;
    for (const t of svg.querySelectorAll('text')) {
      if (t.closest('.layer-travel')) continue;
      t.removeAttribute('dx');
      t.removeAttribute('dy');
      t.style.visibility = '';
      let b;
      try { b = t.getBBox(); } catch (e) { continue; }
      if (!b.width) continue;
      const x0 = camNow.tx + s * b.x, x1 = x0 + s * b.width;
      const y0 = camNow.ty + s * b.y, y1 = y0 + s * b.height;
      if (x1 <= 0 || x0 >= vw || y1 <= 0 || y0 >= vh) continue; // wholly out of frame
      const visW = Math.min(x1, vw - m) - Math.max(x0, m);
      const visH = Math.min(y1, vh - m) - Math.max(y0, m);
      if (visW >= x1 - x0 - 0.5 && visH >= y1 - y0 - 0.5) continue;
      if (visW < 0.3 * (x1 - x0) || visH < 0.3 * (y1 - y0)) { t.style.visibility = 'hidden'; continue; }
      const sx = x0 < m ? m - x0 : x1 > vw - m ? vw - m - x1 : 0;
      const sy = y0 < m ? m - y0 : y1 > vh - m ? vh - m - y1 : 0;
      if (sx) t.setAttribute('dx', (sx / s).toFixed(1));
      if (sy) t.setAttribute('dy', (sy / s).toFixed(1));
    }
  }

  // ---------- apply ----------

  function apply(prev, snap, opts = {}) {
    for (const a of anims) a.cancel();
    anims = [];
    clear(L.travel);
    for (const k in dyn) clear(dyn[k]);
    if (!snap) return;
    measure();

    const st = stationState(run, snap, bySeq);
    const fromCam = camNow;
    camNow = camFor(snap);
    cam.style.transform = camCss(camNow);
    svg.style.setProperty('--inv', (1 / camNow.s).toFixed(4));

    const tiles = drawStack(snap.window.blocks, snap);
    const booth = drawBooth(st);
    const bars = drawPlaque(st);
    const sig = drawSignal(st);
    const drawer = drawCabinet(st);
    const deskCard = drawDesk(st);
    const runlog = drawRunLog(st);
    fitLabels();

    svg.setAttribute('aria-label', describe(snap, st));
    last = snap;

    if (!opts.animate || opts.reduced) return;
    const speed = opts.speed || 1;
    const before = snap.index > 0 ? run.steps[snap.index - 1] : null;
    const was = before ? stationState(run, before, bySeq) : null;

    if (fromCam && Math.abs(fromCam.s - camNow.s) + Math.abs(fromCam.tx - camNow.tx) + Math.abs(fromCam.ty - camNow.ty) > 1) {
      play(cam, [{ transform: camCss(fromCam) }, { transform: camCss(camNow) }], { duration: 950 / speed, easing: CAM_EASE });
    }

    // Beats: one per event, in order, starting as the camera is under way.
    const beats = snap.events.map(e => ({ e, ms: BEAT[e.type] || 0 })).filter(b => b.ms);
    const total = beats.reduce((s, b) => s + b.ms, 0);
    const k = total > 2600 ? 2600 / total : 1;
    let t = 380;
    for (const b of beats) {
      const dur = b.ms * k;
      runBeat(b.e, t / speed, dur / speed, { st, was, tiles, booth, bars, sig, drawer, deskCard, runlog, snap });
      t += dur + 60;
    }
  }

  const BEAT = {
    'user.message': 1400, 'model.request': 1150, 'model.response': 1100,
    'tool.call': 950, 'tool.result': 1000, 'assistant.deliver': 1000, 'run.end': 450,
  };

  function travelOffsets(kind, end, topZ, extra) {
    return routeOffsets(route(kind, topZ, extra), end);
  }

  function frames(offsets, extra = []) {
    return offsets.map((o, i) => ({ transform: `translate(${o[0].toFixed(1)}px, ${o[1].toFixed(1)}px)`, ...(extra[i] || {}) }));
  }

  function runBeat(e, delay, dur, ctx) {
    const { tiles, st, was } = ctx;
    const tileOf = id => tiles[id];
    const topBefore = id => {
      const t = tileOf(id);
      return t ? t.t.z : stackHeight(ctx.snap.window.blocks);
    };
    switch (e.type) {
      case 'user.message': {
        const tile = tileOf('e' + e.seq);
        if (!tile) return;
        const end = [GEO.stack.x + GEO.stack.w / 2, GEO.stack.y + GEO.stack.d / 2, GEO.stack.z + tile.t.z];
        // The question card leaves the desk and rides the track to the tray.
        const card = el('g', { class: 'card k-user transient' }, L.travel);
        const ci = el('g', {}, card);
        cardShape(ci, { x: end[0] - 0.75, y: end[1] - 0.55, z: end[2], w: 1.5, d: 1.1, h: 0.16 }, 'user');
        const off = travelOffsets('desk-tray', end, tile.t.z);
        const travel = dur * 0.5;
        play(ci, frames(off), { delay, duration: travel, easing: 'cubic-bezier(0.33, 0, 0.2, 1)', fill: 'both' });
        play(card, [{ opacity: 1 }, { opacity: 1, offset: 0.92 }, { opacity: 0 }], { delay, duration: travel + 80, fill: 'both' });
        // As it drops in, its text breaks into pieces of about four characters.
        const pieces = tokenPieces(e.text);
        const c = iso(end[0], end[1], end[2] + 1.0);
        const inv = 1 / camNow.s;
        const span = 38 * inv;
        pieces.forEach((p, i) => {
          const g = el('g', { class: 'piece transient' }, L.travel);
          const x = c[0] + (i - (pieces.length - 1) / 2) * span;
          const y = c[1] - (22 + (i % 2) * 12) * inv;
          el('rect', { x: (x - 18 * inv).toFixed(1), y: (y - 14 * inv).toFixed(1), width: (36 * inv).toFixed(1), height: (20 * inv).toFixed(1), rx: 2 * inv, class: 'piece-bg' }, g);
          text(g, x, y + 1, p.replace(/ /g, '\u00B7'), 'piece-t', { 'text-anchor': 'middle' });
          const tx = c[0] - x, ty = c[1] + 22 - y;
          play(g, [
            { transform: 'translate(0px, 6px)', opacity: 0 },
            { transform: 'translate(0px, 0px)', opacity: 1, offset: 0.3 },
            { transform: 'translate(0px, 0px)', opacity: 1, offset: 0.55 },
            { transform: `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(0.4)`, opacity: 0 },
          ], { delay: delay + travel + i * 40, duration: dur * 0.5, fill: 'both' });
        });
        play(tile.g, [{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], { delay, duration: dur + pieces.length * 40 });
        if (tile.label) play(tile.label, [{ opacity: 0 }, { opacity: 0, offset: 0.85 }, { opacity: 1 }], { delay, duration: dur + 300 });
        return;
      }
      case 'model.request': {
        // A copy of the whole stack rides to the booth; earlier stacks ride beside it as ghosts.
        const reqs = st.requests;
        const idx = reqs.findIndex(r => r.eventId === 'e' + e.seq);
        if (idx < 0) return;
        const S = GEO.stack;
        const start = [S.x + S.w / 2, S.y + S.d / 2, S.z];
        const off = routeOffsets(route('tray-booth', 0), start);
        const copy = el('g', { class: 'copy transient' }, L.travel);
        for (const t of stackLayout(reqs[idx].blocks)) {
          const b = { x: S.x, y: S.y, z: S.z + t.z, w: S.w, d: S.d, h: t.h - 0.035 };
          const tg = el('g', { class: 'tile k-' + t.kind }, copy);
          const f = boxFaces(b);
          el('polygon', { class: 'f-left', points: pts(f.left) }, tg);
          el('polygon', { class: 'f-right', points: pts(f.right) }, tg);
          el('polygon', { class: 'f-top', points: pts(f.top) }, tg);
          const band = Math.min(0.12, b.h * 0.45);
          el('polygon', { class: 'rband', points: pts(yFace(b.x, b.x + b.w, b.y + b.d, b.z + b.h - band, b.z + b.h)) }, tg);
        }
        const tok = iso(start[0], start[1], S.z + reqs[idx].height + 0.4);
        text(copy, tok[0], tok[1], fmtInt(reqs[idx].tokens), 'num num-ride', { 'text-anchor': 'middle' });
        const fade = off.map((_, i) => (i === off.length - 1 ? { opacity: 0 } : { opacity: 1 }));
        play(copy, frames(off, fade), { delay, duration: dur * 0.8, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'both' });
        reqs.slice(0, idx).forEach((r, j) => {
          const gb = { x: S.x - 2.9 * (idx - j), y: S.y, z: S.z, w: S.w, d: S.d, h: r.height };
          const gg = el('g', { class: 'ghost transient' }, L.travel);
          el('polygon', { class: 'ghost-sil', points: pts(boxFaces(gb).outline) }, gg);
          const lp = iso(gb.x + gb.w / 2, gb.y + gb.d / 2, gb.z + gb.h + 0.4);
          text(gg, lp[0], lp[1], fmtInt(r.tokens), 'num num-ghost', { 'text-anchor': 'middle' });
          play(gg, frames(off, fade), { delay: delay + 70 * (j + 1), duration: dur * 0.8, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'both' });
        });
        // The booth lights as the copy goes in; the new bar settles on the plaque.
        play(ctx.booth.panel, [{ opacity: 0.15 }, { opacity: 0.15, offset: 0.75 }, { opacity: 1 }], { delay, duration: dur });
        play(ctx.booth.port, [{ opacity: 0 }, { opacity: 0, offset: 0.75 }, { opacity: 1 }], { delay, duration: dur });
        const bar = ctx.bars[idx];
        if (bar) play(bar, [{ opacity: 0, transform: 'translate(0px, 10px)' }, { opacity: 1, transform: 'translate(0px, 0px)' }], { delay: delay + dur * 0.7, duration: 520 });
        return;
      }
      case 'model.response': {
        const tile = tileOf('e' + e.seq);
        // The booth empties and goes dark: the model keeps nothing.
        const B = GEO.booth;
        const lit = el('polygon', { class: 'panel lit k-model transient', points: pts(yFace(B.x + 0.5, B.x + B.w - 0.5, B.y + B.d, 3.6, 4.6)) }, L.travel);
        play(lit, [{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { delay, duration: dur * 0.7, fill: 'both' });
        if (tile) {
          const end = [GEO.stack.x + GEO.stack.w / 2, GEO.stack.y + GEO.stack.d / 2, GEO.stack.z + tile.t.z];
          const off = travelOffsets('booth-tray', end, tile.t.z);
          play(tile.inner, frames(off), { delay, duration: dur * 0.85, easing: 'cubic-bezier(0.33, 0, 0.2, 1)' });
          if (tile.label) play(tile.label, [{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], { delay, duration: dur });
        }
        if (was && was.signal.state !== st.signal.state) {
          play(ctx.sig, [{ opacity: 0.1, transform: 'translate(0px, -6px)' }, { opacity: 1, transform: 'translate(0px, 0px)' }], { delay: delay + dur * 0.55, duration: 450 });
        }
        return;
      }
      case 'tool.call': {
        if (!ctx.drawer) return;
        const [z0] = GEO.drawers[st.drawer.slot];
        const S = GEO.stack;
        const top = stackHeight(ctx.snap.window.blocks.filter(b => Number(b.id.slice(1)) < e.seq || !/^e\d+$/.test(b.id)));
        const start = [S.x + S.w / 2, S.y + S.d / 2, S.z + top];
        const end = [19.8, 13.35, z0 + 0.3];
        const card = el('g', { class: 'card k-tool-call transient' }, L.travel);
        const ci = el('g', {}, card);
        cardShape(ci, { x: end[0] - 0.7, y: end[1] - 0.5, z: end[2], w: 1.4, d: 1.0, h: 0.16 }, 'tool-call');
        const lp = iso(end[0], end[1], end[2] + 0.9);
        text(ci, lp[0], lp[1], e.name, 'card-t', { 'text-anchor': 'middle' });
        const off = routeOffsets(route('tray-cabinet', top, { z: z0 + 0.3 }).map((p, i) => (i === 0 ? start : p)), end);
        play(ci, frames(off), { delay, duration: dur * 0.75, easing: 'cubic-bezier(0.33, 0, 0.2, 1)', fill: 'both' });
        play(card, [{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { delay, duration: dur * 0.85, fill: 'both' });
        const shut = routeOffsets([[0, -1.0, 0]], [0, 0, 0])[0];
        play(ctx.drawer.inner, [{ transform: `translate(${shut[0].toFixed(1)}px, ${shut[1].toFixed(1)}px)` }, { transform: 'translate(0px, 0px)' }], { delay: delay + dur * 0.6, duration: 420 });
        return;
      }
      case 'tool.result': {
        const tile = tileOf('e' + e.seq);
        if (!tile) return;
        const [z0] = ctx.drawer ? GEO.drawers[st.drawer.slot] : [1];
        const end = [GEO.stack.x + GEO.stack.w / 2, GEO.stack.y + GEO.stack.d / 2, GEO.stack.z + tile.t.z];
        const off = travelOffsets('cabinet-tray', end, tile.t.z, { z: z0 + 0.3 });
        play(tile.inner, frames(off), { delay, duration: dur * 0.9, easing: 'cubic-bezier(0.33, 0, 0.2, 1)' });
        if (tile.label) play(tile.label, [{ opacity: 0 }, { opacity: 0, offset: 0.85 }, { opacity: 1 }], { delay, duration: dur });
        return;
      }
      case 'assistant.deliver': {
        if (!ctx.deskCard) return;
        const end = [2.65, 8.45, GEO.desk.h];
        const off = routeOffsets(route('tray-desk', stackHeight(ctx.snap.window.blocks)), end);
        play(ctx.deskCard, frames(off), { delay, duration: dur * 0.9, easing: 'cubic-bezier(0.33, 0, 0.2, 1)' });
        return;
      }
      case 'run.end': {
        play(ctx.runlog, [{ opacity: 0 }, { opacity: 1 }], { delay, duration: dur });
        return;
      }
      default:
    }
  }

  function describe(snap, st) {
    const n = snap.window.blocks.length;
    const parts = [
      `Tray: ${n} ${n === 1 ? 'block' : 'blocks'}, ${fmtInt(snap.window.total)} tokens est.`,
      st.booth.state === 'holding' ? `Model booth holds a copy of ${fmtInt(st.booth.tokens)} tokens.` : 'Model booth is empty.',
      `Signal: ${st.signal.state}.`,
    ];
    if (st.drawer) parts.push(`Tool drawer open: ${st.drawer.text}.`);
    if (st.desk) parts.push('The answer is on your desk.');
    if (st.runEnd) parts.push('Run log: ' + st.runEnd.text + '.');
    return 'Machine room. ' + parts.join(' ');
  }

  function resize() {
    if (last && svg.isConnected) apply(null, last, { animate: false });
  }

  function destroy() {
    for (const a of anims) a.cancel();
    anims = [];
    svg.remove();
  }

  measure();
  // Label widths change when the web fonts arrive; refit then.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  return { apply, destroy, resize };
}
