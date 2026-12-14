// Strip Board renderer (proposal): createBoard(el, run) -> { apply(prev, snap, opts), destroy() }.
// State first, motion second: apply cancels running motion, sets the step's final DOM
// synchronously, then (only when opts.animate) plays the step's events as strip motion.
// Every moving piece that is not a rack strip is a ghost in the .fly layer; ghosts carry no
// data hooks and are removed when their motion ends or is cancelled.

import { fmtInt, fmtMetric } from './course-core/format.js';
import { KIND_NAME, indexRun, boardState, blockText, bundleOf, slotScale, seqOf, activeStations } from './board.layout.js';

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
let uidN = 0;

export function h(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style') n.style.cssText = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}

// Struck numerals: the new value snaps in; the old one, struck through, fades in one beat.
export function struck() {
  return h('span', { class: 'struck' }, h('span', { class: 'now' }));
}

export function setStruck(el, text, animate, motion, speed = 1) {
  const now = el.firstChild;
  const old = now.textContent;
  now.textContent = text;
  if (!animate || !old || old === text) return;
  const was = h('span', { class: 'was', 'aria-hidden': 'true' }, old);
  el.append(was);
  const a = was.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520 / speed, easing: 'ease-out', fill: 'forwards' });
  a.onfinish = () => was.remove();
  motion.push({ a, el: was });
}

// A station's name plate: solid, with its job line; it never dims.
function plate(name, job, extra) {
  return h('div', { class: 'plate' },
    h('p', { class: 'pn' }, name, h('span', { class: 'pj' }, job)), extra);
}

// The turned-over view of a message: kind band, fields, text. Used by strips and the ledger.
export function backView(kind, code, fields, text) {
  return h('div', { class: 'back-view', 'data-kind': kind },
    h('span', { class: 'band' }, h('span', { class: 'code' }, code)),
    h('dl', { class: 'fields' }, ...fields.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))),
    text ? h('p', { class: 'bv-text' }, text) : null);
}

// The printed face of a strip: header band with its code, label, tokens, step.
function face(b, tag, attrs) {
  return h(tag, Object.assign({ class: 'front' }, attrs),
    h('span', { class: 'band' }, h('span', { class: 'code' }, b.code)),
    h('span', { class: 'f-label' }, b.label),
    h('span', { class: 'f-tok' }, fmtInt(b.tokens)),
    h('span', { class: 'f-step' }, 's' + b.step));
}

function ghostStrip(b) {
  return h('div', { class: 'strip ghost', 'data-kind': b.kind },
    h('div', { class: 'slab' }, face(b, 'span'), h('span', { class: 'edge' })));
}

export function createBoard(el, run) {
  const ix = indexRun(run);
  const motion = [];
  const strips = new Map();
  let flipped = null;
  let state = null;
  let speed = 1;

  // ---- drawn once ----
  const padSurface = h('div', { class: 'pad-surface' });
  const pad = h('section', { class: 'station pad', 'data-station': 'you', 'aria-label': 'You' },
    plate('You', 'asks, reads the answer'), padSurface);

  // Metrics live on the plates of the stations they count, each a struck numeral.
  const metricEls = new Map();
  function metric(id, label, unit) {
    const def = run.metricsDef.find(m => m.id === id);
    if (!def) return null;
    const v = struck();
    const delta = h('span', { class: 'delta' });
    const el = h('p', { class: 'pm', 'data-metric': id }, label ? h('span', { class: 'pm-l' }, label) : null,
      h('span', { class: 'pm-v' }, v, unit ? h('span', { class: 'u' }, unit) : null, delta));
    metricEls.set(id, { el, v, delta, format: def.format });
    return el;
  }
  const counter = metric('window_tokens', null, ' tokens est.') || h('p', { class: 'pm' });
  const rack = h('ol', { class: 'rack', 'aria-label': 'Context window, kept by the harness: one strip per block' });
  const foot = h('div', { class: 'rack-foot' });
  const rackCol = h('section', { class: 'station rack-col', 'data-station': 'window', 'aria-label': 'Context window' },
    plate('Context window', 'kept by the harness', counter),
    rack, foot);

  const lampState = h('span', { class: 'vh' });
  const lamp = h('div', { class: 'lamp', 'data-lamp': 'loop' },
    h('span', { class: 'bulb-row', 'data-which': 'loop' }, h('span', { class: 'bulb', 'aria-hidden': 'true' }), 'LOOP'),
    h('span', { class: 'bulb-row', 'data-which': 'stop' }, h('span', { class: 'bulb', 'aria-hidden': 'true' }), 'STOP'),
    lampState);

  const ticks = h('div', { class: 'ticks' });
  const bundle = h('div', { class: 'bundle' });
  const well = h('div', { class: 'well', 'aria-hidden': 'true' }, ticks, bundle);
  const slotLabel = h('p', { class: 'slot-label' });
  const slotSub = h('p', { class: 'slot-sub' });
  const slotVh = h('span', { class: 'vh' });
  const slot = h('section', { class: 'station slot', 'data-station': 'model', 'data-slot': 'empty', 'aria-label': 'Model' },
    plate('Model', 'reads the window, keeps nothing', metric('model_calls', 'calls')), well, slotLabel, slotSub, slotVh);

  const prName = h('span', { class: 'pr-name' });
  const prArgs = h('span', { class: 'pr-args' });
  const prDisplay = h('p', { class: 'pr-display' }, prName, prArgs);
  const mouth = h('div', { class: 'mouth', 'aria-hidden': 'true' });
  const prBody = h('div', { class: 'pr-body', 'aria-hidden': 'true' }, mouth);
  const toolNames = ix.firstRequest ? ix.firstRequest.tools.map(t => t.name).join(', ') : 'none';
  const printer = h('section', { class: 'station printer', 'data-station': 'tool', 'aria-label': 'Tool' },
    plate('Tool', toolNames, metric('tool_calls', 'calls')), prBody, prDisplay);
  const stations = [pad, rackCol, slot, printer];

  const fly = h('div', { class: 'fly', 'aria-hidden': 'true' });
  const board = h('div', { class: 'board', 'data-board': '' }, pad, rackCol, lamp, slot, printer, fly);
  const view = h('div', { class: 'view' }, board);
  el.append(view);

  // ---- strips ----
  function setFlip(id, focus) {
    flipped = id;
    for (const [sid, s] of strips) {
      const on = sid === id;
      s.li.toggleAttribute('data-flipped', on);
      s.front.setAttribute('aria-expanded', String(on));
      s.back.inert = !on;
      s.front.inert = on;
    }
    if (!focus) return;
    const s = strips.get(id || focus);
    if (s) (id ? s.turn : s.front).focus({ preventScroll: true });
  }

  function makeStrip(b) {
    const backId = 'sb' + (++uidN);
    const noteId = backId + 'n';
    const front = face(b, 'button', {
      type: 'button', 'aria-expanded': 'false', 'aria-controls': backId, 'aria-describedby': noteId,
      'aria-label': `${KIND_NAME[b.kind]} strip, ${b.label}, ${fmtInt(b.tokens)} tokens est., step ${b.step}. Turn over for its fields`,
    });
    const note = h('span', { class: 'note', id: noteId }, blockText(ix, b));
    const fields = h('dl', { class: 'fields' });
    const turn = h('button', { type: 'button', class: 'turn' }, 'Turn back');
    const back = h('div', { class: 'back', id: backId, role: 'group', 'aria-label': `Fields of ${b.label}` }, fields, turn);
    back.inert = true;
    const li = h('li', { class: 'strip', 'data-win-block': b.id, 'data-kind': b.kind },
      h('div', { class: 'slab' }, front, back, note, h('span', { class: 'edge' })));
    front.addEventListener('click', () => setFlip(b.id, b.id));
    turn.addEventListener('click', () => setFlip(null, b.id));
    back.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); setFlip(null, b.id); } });
    return { li, front, back, fields, turn };
  }

  function fillFields(s, b) {
    const hit = ix.events.get(b.id);
    const stepName = run.steps[b.step - 1] ? run.steps[b.step - 1].name : '';
    const rows = [
      ['block', b.id], ['kind', `${b.code} · ${KIND_NAME[b.kind]}`],
      ['tokens', `${fmtInt(b.tokens)} est.`], ['cached', b.cached ? 'yes' : 'no'],
      ['event', hit ? hit.event.type : 'run.start'], ['step', `${b.step} · ${stepName}`],
    ];
    s.fields.replaceChildren(...rows.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))));
  }

  function syncRack(blocks) {
    const keep = new Set(blocks.map(b => b.id));
    for (const [id, s] of strips) {
      if (keep.has(id)) continue;
      s.li.remove();
      strips.delete(id);
      if (flipped === id) flipped = null;
    }
    blocks.forEach((b, i) => {
      let s = strips.get(b.id);
      if (!s) { s = makeStrip(b); strips.set(b.id, s); }
      fillFields(s, b);
      if (rack.children[i] !== s.li) rack.insertBefore(s.li, rack.children[i] || null);
    });
    setFlip(flipped, null);
  }

  // ---- slot ----
  function wellScale() {
    return slotScale(ix, Math.max(60, well.clientHeight - 14));
  }

  function slicesInto(target, blocks, scale) {
    target.replaceChildren(...blocks.map(b =>
      h('span', { class: 'slice', 'data-kind': b.kind, 'data-slice': b.id, style: `height:${Math.max(2, b.tokens * scale).toFixed(1)}px` })));
  }

  function renderSlot(st) {
    const scale = wellScale();
    slicesInto(bundle, st.reading ? st.reading.slices : [], scale);
    ticks.replaceChildren(...st.ticks.map(n =>
      h('span', { class: 'tick', 'data-tick': n, style: `bottom:${(7 + n * scale).toFixed(1)}px` }, h('span', { class: 'tick-l' }, fmtInt(n)))));
  }

  // ---- final state ----
  function setMetrics(snap, animate) {
    const before = snap.index > 0 ? run.steps[snap.index - 1].metrics : {};
    for (const [id, m] of metricEls) {
      const val = snap.metrics[id];
      const changed = snap.changedMetrics.includes(id);
      setStruck(m.v, fmtMetric(val, m.format), animate, motion, speed);
      m.el.toggleAttribute('data-changed', changed);
      const d = val - (before[id] || 0);
      m.delta.textContent = changed ? `${d >= 0 ? '+' : ''}${fmtInt(d)}` : '';
    }
  }

  function setState(st, animate) {
    syncRack(st.blocks);

    foot.replaceChildren();
    if (st.runEnd) {
      const b = { code: 'SYS', kind: 'system', label: '', tokens: 0, step: st.step };
      const endStrip = h('div', { class: 'strip end-strip', 'data-run-end': st.runEnd.eventId, 'data-kind': 'system' },
        h('div', { class: 'slab' },
          h('span', { class: 'front' },
            h('span', { class: 'band' }, h('span', { class: 'code' }, b.code)),
            h('span', { class: 'end-text' }, `RUN END · ${fmtInt(st.runEnd.turns)} TURNS`),
            h('span', { class: 'f-step' }, st.runEnd.reason)),
          h('span', { class: 'edge' })));
      foot.append(endStrip);
    }

    lamp.dataset.lamp = st.lamp;
    lampState.textContent = st.lamp === 'stop'
      ? 'Loop lamp: STOP is lit, the last reply had no tool call.'
      : 'Loop lamp: LOOP is lit, the loop goes on.';

    slot.dataset.slot = st.reading ? 'reading' : 'empty';
    slotLabel.textContent = st.reading ? `reading ${fmtInt(st.reading.tokens)}` : 'empty';
    slotSub.textContent = st.reading ? `${st.reading.slices.length} strips copied`
      : st.lastRead ? `last read ${fmtInt(st.lastRead)}` : 'nothing sent yet';
    slotVh.textContent = st.ticks.length ? `Earlier bundles: ${st.ticks.map(fmtInt).join(', ')} tokens est.` : '';
    renderSlot(st);

    prName.textContent = st.printer ? st.printer.name : 'idle';
    prArgs.textContent = st.printer ? st.printer.args : '';
    printer.toggleAttribute('data-ran', !!st.printer);

    padSurface.replaceChildren();
    if (st.delivered) {
      padSurface.append(h('div', { class: 'delivered', 'data-delivered': st.delivered.eventId },
        h('span', { class: 'band' }, h('span', { class: 'code' }, 'MDL')),
        h('span', { class: 'd-text' }, st.delivered.text)));
    }
  }

  // ---- motion ----
  function pos(node) {
    let x = 0;
    let y = 0;
    let n = node;
    while (n && n !== board) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: node.offsetWidth, h: node.offsetHeight };
  }

  function anim(node, frames, dur, delay, fill = 'backwards') {
    const a = node.animate(frames, { duration: dur / speed, delay: delay / speed, easing: 'linear', fill });
    motion.push({ a });
    return a;
  }

  // A ghost lives in the fly layer, invisible until its animation runs, gone after.
  function ghost(node, at, frames, dur, delay) {
    node.classList.add('ghost');
    node.style.cssText += `;left:${at.x}px;top:${at.y}px;width:${at.w}px;height:${at.h}px`;
    fly.append(node);
    const a = node.animate(frames, { duration: dur / speed, delay: delay / speed, easing: 'linear', fill: 'forwards' });
    a.onfinish = () => node.remove();
    motion.push({ a, el: node });
    return a;
  }

  const k = (o, extra) => Object.assign({ easing: EASE }, o, extra);

  // A real rack strip arrives from point `from`, scaled `s0` there, and settles in its holder.
  function arrive(li, from, delay, dur, s0, hold) {
    const to = pos(li);
    const dx = from.x - to.x;
    const dy = from.y - to.y;
    anim(li, [
      k({ transform: `translate3d(${dx}px,${dy}px,0) scale(${s0[0]},${s0[1]})` }),
      k({ offset: hold, transform: `translate3d(${dx}px,${dy - 6}px,22px) scale(${s0[0] < 0.3 ? 0.45 : s0[0]})` }),
      k({ offset: 0.84, transform: 'translate3d(0,0,10px) scale(1)' }),
      k({ offset: 0.93, transform: 'translate3d(0,0,-2px)' }),
      { transform: 'none' }], dur, delay);
  }

  function drop(node, delay) {
    anim(node, [
      k({ transform: 'translate3d(0,-10px,46px)' }),
      k({ offset: 0.82, transform: 'translate3d(0,0,-2px)' }),
      { transform: 'none' }], 560, delay);
  }

  function play(snap, st) {
    const scale = wellScale();
    const wp = pos(well);
    const bp = pos(bundle);
    const slotMouth = { x: wp.x - 24, y: wp.y + wp.h * 0.35 };
    let slotFrom = 0; // when, within this step, a bundle is in the slot
    let t = 0;
    if (snap.index === 0) {
      const end = getComputedStyle(board).transform;
      if (end && end !== 'none') anim(board, [k({ transform: 'rotateX(4deg)' }), { transform: end }], 900, 0);
    }
    for (const e of snap.events) {
      const id = 'e' + e.seq;
      if (e.type === 'run.start') {
        ['system', 'tools'].forEach((bid, i) => { const s = strips.get(bid); if (s) drop(s.li, t + i * 90); });
        t += 640;
      } else if (e.type === 'user.message') {
        const s = strips.get(id);
        if (s) { const p = pos(padSurface); arrive(s.li, { x: p.x + 6, y: p.y + 10 }, t, 1050, [0.05, 0.4], 0.3); }
        t += 1050;
      } else if (e.type === 'model.request') {
        const req = st.requests.find(r => r.eventId === id);
        if (!req) continue;
        const blocks = bundleOf(st.blocks, req.tokens).filter(b => strips.has(b.id));
        if (!blocks.length) continue;
        const r0 = pos(strips.get(blocks[0].id).li);
        const rl = pos(strips.get(blocks[blocks.length - 1].id).li);
        const gh = rl.y + rl.h - r0.y;
        const group = h('div', { class: 'g-bundle' });
        blocks.forEach((b, i) => {
          const p = pos(strips.get(b.id).li);
          const g = ghostStrip({ ...b });
          g.style.cssText = `left:0;top:${p.y - r0.y}px;width:${p.w}px;height:${p.h}px`;
          group.append(g);
          g.animate([{ transform: 'none' }, k({ offset: 0.26, transform: `translate3d(${i * 3}px,${-i * 2}px,${i * 3}px)` }),
            { offset: 0.6, transform: 'none' }, { transform: 'none' }], { duration: 1100 / speed, delay: t / speed, fill: 'both' });
        });
        const th = Math.max(6, req.tokens * scale);
        const dx = bp.x - r0.x;
        const dy = bp.y + bp.h - th - r0.y;
        ghost(group, { x: r0.x, y: r0.y, w: r0.w, h: gh }, [
          k({ opacity: 1, transform: 'translate3d(0,0,0)' }),
          k({ opacity: 1, offset: 0.26, transform: 'translate3d(10px,-8px,30px)' }),
          k({ opacity: 1, offset: 0.9, transform: `translate3d(${dx}px,${dy}px,8px) scale(${bp.w / r0.w},${th / gh})` }),
          { opacity: 0, transform: `translate3d(${dx}px,${dy}px,0) scale(${bp.w / r0.w},${th / gh})` }], 1100, t);
        if (st.reading && st.reading.eventId === id) {
          anim(bundle, [{ opacity: 0 }, { opacity: 1 }], 220, t + 980);
          anim(slotLabel, [{ opacity: 0 }, { opacity: 1 }], 220, t + 980);
          const tick = ticks.lastElementChild;
          if (tick) anim(tick, [k({ transform: 'scaleX(0)' }), { transform: 'none' }], 500, t + 300);
        }
        slotFrom = t + 990;
        t += 1150;
      } else if (e.type === 'model.response') {
        const s = strips.get(id);
        if (s) arrive(s.li, slotMouth, t, 900, [0.5, 0.5], 0.2);
        const req = st.requests.filter(r => seqOf(r.eventId) < e.seq).pop();
        if (req) {
          const wipe = h('div', { class: 'bundle g-wipe' });
          slicesInto(wipe, bundleOf(st.blocks, req.tokens), scale);
          const span = t + 1300 - slotFrom;
          const hold = (t + 880 - slotFrom) / span;
          ghost(wipe, bp, [{ opacity: 1, transform: 'none' }, k({ opacity: 1, offset: hold, transform: 'none' }),
            { opacity: 0, transform: 'translateY(34px)' }], span, slotFrom);
        }
        anim(slotLabel, [{ opacity: 0 }, { opacity: 1 }], 200, t + 900);
        if (st.lamp === 'stop' && e.stop !== 'tool_call') {
          anim(lamp.querySelector('[data-which="stop"] .bulb'), [k({ transform: 'scale(.3)', opacity: 0.2 }), { transform: 'none', opacity: 1 }], 460, t + 900);
        }
        slotFrom = 0;
        t += 1320;
      } else if (e.type === 'tool.call') {
        const bid = ix.callBlock.get(e.id);
        const s = strips.get(bid);
        const b = st.blocks.find(x => x.id === bid);
        if (s && b) {
          const p = pos(s.li);
          const m = pos(mouth);
          const dx = m.x + m.w / 2 - p.w * 0.275 - p.x;
          const dy = m.y - p.h * 0.55 - p.y;
          ghost(ghostStrip(b), p, [
            k({ opacity: 1, transform: 'none' }),
            k({ opacity: 1, offset: 0.25, transform: 'translate3d(0,0,26px)' }),
            k({ opacity: 1, offset: 0.82, transform: `translate3d(${dx}px,${dy}px,14px) scale(.55)` }),
            { opacity: 0, transform: `translate3d(${dx}px,${dy + 12}px,0) scale(.55,.08)` }], 950, t);
        }
        anim(prDisplay, [{ opacity: 0 }, { opacity: 1 }], 200, t + 800);
        anim(prBody, [{ transform: 'none' }, { transform: 'translateY(1.5px)' }, { transform: 'none' }], 140, t + 820);
        t += 980;
      } else if (e.type === 'tool.result') {
        const s = strips.get(id);
        if (s) { const m = pos(mouth); arrive(s.li, { x: m.x + m.w / 2 - s.li.offsetWidth * 0.275, y: m.y }, t, 1050, [0.55, 0.06], 0.32); }
        t += 1050;
      } else if (e.type === 'assistant.deliver') {
        const reply = st.blocks.filter(b => b.kind === 'model').pop();
        const s = reply && strips.get(reply.id);
        const dv = padSurface.firstElementChild;
        if (s) {
          const p = pos(s.li);
          const d = pos(padSurface);
          ghost(ghostStrip(reply), p, [
            k({ opacity: 1, transform: 'none' }),
            k({ opacity: 1, offset: 0.22, transform: 'translate3d(0,0,26px)' }),
            k({ opacity: 1, offset: 0.9, transform: `translate3d(${d.x - p.x}px,${d.y - p.y}px,12px) scale(${d.w / p.w})` }),
            { opacity: 0, transform: `translate3d(${d.x - p.x}px,${d.y - p.y}px,0) scale(${d.w / p.w})` }], 1000, t);
        }
        if (dv) anim(dv, [{ opacity: 0 }, { opacity: 1 }], 260, t + 880);
        t += 1100;
      } else if (e.type === 'run.end') {
        const endStrip = foot.firstElementChild;
        if (endStrip) {
          anim(endStrip, [k({ opacity: 0, transform: 'translate3d(0,-10px,46px)' }),
            k({ opacity: 1, offset: 0.82, transform: 'translate3d(0,0,-2px)' }), { opacity: 1, transform: 'none' }], 600, t);
        }
        t += 600;
      }
    }
  }

  function cancelAll() {
    for (const m of motion) { if (m.a) m.a.cancel(); if (m.el) m.el.remove(); }
    motion.length = 0;
    for (const n of fly.querySelectorAll('.g-bundle .strip')) n.getAnimations().forEach(a => a.cancel());
    fly.replaceChildren();
  }

  function onResize() { if (state) renderSlot(state); }
  window.addEventListener('resize', onResize);

  return {
    apply(prev, snap, opts = {}) {
      cancelAll();
      speed = opts.speed > 0 ? opts.speed : 1;
      const animate = !!opts.animate && !opts.reduced;
      state = boardState(ix, snap);
      setState(state, animate);
      setMetrics(snap, animate);
      const on = activeStations(snap);
      for (const st of stations) st.dataset.active = on.has(st.dataset.station) ? 'yes' : 'no';
      board.dataset.step = String(state.step);
      if (animate) play(snap, state);
    },
    destroy() {
      cancelAll();
      window.removeEventListener('resize', onResize);
      view.remove();
      strips.clear();
    },
  };
}
