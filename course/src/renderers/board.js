// The Strip Board renderer: createBoard(el, run) -> { apply(prev, snap, opts), destroy() }.
// A control board in three-quarter perspective (CSS 3D on HTML) with four stations: You (the
// pad), Context window (the rack, kept by the harness), Model (the dark slot) and Tool (the
// printer), and the LOOP/STOP lamp beside the rack. Everything it shows comes from
// boardState in board.layout.js; this file only applies it.
//
// State first, motion second: apply cancels running motion, sets the step's final DOM
// synchronously, then, only when opts.animate, plays the step's events as strip motion.
// Moving pieces that are not rack strips are ghosts in the fly layer: they carry no data hooks
// and are removed when their motion ends or is cancelled. Final state is never set in a
// finish handler.

import { h } from '../core/dom.js';
import { fmtInt, fmtMetric } from '../core/format.js';
import {
  CODE, KIND_NAME, indexRun, boardState, blockText, bundleOf, activeStations, plateMetrics, lampText,
  RACK_MAX, rackView, rackMoreText, slotScale, sliceHeights, stackHeight, tickMarks, metricDelta,
} from './board.layout.js';

// Below this width the board is flattened and the rack shows fewer strips (board.css agrees).
const NARROW = '(max-width: 620px)';

// The same curve as --ease in tokens.css: Web Animations take a timing function, not var().
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const ease = (frame) => Object.assign({ easing: EASE }, frame);

let uid = 0;

function plural(n, word) {
  return `${fmtInt(n)} ${word}${n === 1 ? '' : 's'}`;
}

function seqOf(eventId) {
  return Number(String(eventId).slice(1)) || 0;
}

// A station's name plate: solid, with its job line; it never dims.
function plate(name, job, ...extra) {
  return h('div', { class: 'bd-plate' },
    h('p', { class: 'bd-pn' }, name, h('span', { class: 'bd-pj' }, job)), ...extra);
}

// A strip's printed band: its kind's colour and its code, so the kind is never colour alone.
function band(code) {
  return h('span', { class: 'bd-band' }, h('span', { class: 'bd-code' }, code));
}

// The printed face of a strip: band, label, tokens, the step it arrived in.
function face(tag, b, attrs) {
  return h(tag, Object.assign({ class: 'bd-front' }, attrs),
    band(b.code),
    h('span', { class: 'bd-label' }, b.label),
    h('span', { class: 'bd-tok' }, fmtInt(b.tokens)),
    h('span', { class: 'bd-step' }, 's' + b.step));
}

// What the Model slot says: reading a bundle, or empty with what it read last. A bundle whose
// leading blocks do not add up to the request's tokens is drawn with a note that its slices
// are not to scale, never as if they were.
export function slotText(st) {
  const r = st.reading;
  if (r) {
    return { slot: 'reading', label: `reading ${fmtInt(r.tokens)} est.`, sub: `${plural(r.slices.length, 'strip')} copied`,
      note: r.exact ? null : 'slices not to scale' };
  }
  const sub = st.lastRead !== null ? `last read ${fmtInt(st.lastRead)} est.` : 'nothing sent yet';
  return { slot: 'empty', label: 'empty', sub, note: null };
}

function ghostStrip(b) {
  return h('div', { class: 'bd-strip', 'data-kind': b.kind },
    h('div', { class: 'bd-slab' }, face('span', b), h('span', { class: 'bd-edge' })));
}

export function createBoard(el, run) {
  const ix = indexRun(run);
  const plates = plateMetrics(run.metricsDef || []);
  const motion = [];          // {a: Animation, el?: ghost to remove}
  const strips = new Map();   // block id -> {li, front, back, fields, turn}
  let flipped = null;         // the block id turned over
  let state = null;
  let speed = 1;

  // ---- metrics: struck numerals on the plates they count ----
  const metricEls = new Map();
  function metric(id, label) {
    const def = (run.metricsDef || []).find(m => m.id === id);
    const value = h('span', { class: 'bd-now', 'data-metric-value': '' });
    const num = h('span', { class: 'bd-num' }, value);
    const delta = h('span', { class: 'bd-delta' });
    const node = h('p', { class: 'bd-metric', 'data-metric': id },
      h('span', { class: 'bd-mv' }, num, label ? h('span', { class: 'bd-mu' }, label) : null, delta));
    metricEls.set(id, { node, value, num, delta, format: def ? def.format : 'int' });
    return node;
  }
  const metricsFor = (where, label) => plates[where].map(id => metric(id, label(id)));
  const defLabel = id => {
    const def = (run.metricsDef || []).find(m => m.id === id);
    return def ? def.label : id;
  };

  // ---- drawn once ----
  const padSurface = h('div', { class: 'bd-pad-surface' });
  const pad = h('section', { class: 'bd-station bd-pad', 'data-station': 'you', 'aria-label': 'You' },
    plate('You', 'asks, reads the answer'), padSurface);

  // The rack takes focus when the strip that held it leaves, so focus never falls to the page.
  const more = h('li', { class: 'bd-more', 'data-rack-more': '', hidden: true });
  const rack = h('ol', { class: 'bd-rack', tabindex: '-1', 'aria-label': 'Context window, kept by the harness: one strip per block' }, more);
  const foot = h('div', { class: 'bd-rack-foot' });
  const rackCol = h('section', { class: 'bd-station bd-rack-col', 'data-station': 'window', 'aria-label': 'Context window' },
    plate('Context window', 'kept by the harness', ...metricsFor('window', id => (id === 'window_tokens' ? 'tokens est.' : defLabel(id)))),
    rack, foot);

  const lampVh = h('span', { class: 'vh' });
  const lamp = h('div', { class: 'bd-lamp', 'data-lamp': 'loop' },
    h('span', { class: 'bd-bulb-row', 'data-which': 'loop', 'aria-hidden': 'true' }, h('span', { class: 'bd-bulb' }), 'LOOP'),
    h('span', { class: 'bd-bulb-row', 'data-which': 'stop', 'aria-hidden': 'true' }, h('span', { class: 'bd-bulb' }), 'STOP'),
    lampVh);

  const ticks = h('div', { class: 'bd-ticks' });
  const bundle = h('div', { class: 'bd-bundle' });
  const well = h('div', { class: 'bd-well', 'aria-hidden': 'true' }, ticks, bundle);
  const slotLabel = h('p', { class: 'bd-slot-label' });
  const slotSub = h('p', { class: 'bd-slot-sub' });
  const slotNote = h('p', { class: 'bd-slot-note', hidden: true });
  const slotVh = h('span', { class: 'vh' });
  const slot = h('section', { class: 'bd-station bd-slot', 'data-station': 'model', 'data-slot': 'empty', 'aria-label': 'Model' },
    plate('Model', 'reads the window, keeps nothing', ...metricsFor('model', id => (id === 'model_calls' ? 'calls' : defLabel(id)))),
    well, slotLabel, slotSub, slotNote, slotVh);

  const prName = h('span', { class: 'bd-pr-name' });
  const prArgs = h('span', { class: 'bd-pr-args' });
  const prDisplay = h('p', { class: 'bd-pr-display' }, prName, prArgs);
  const mouth = h('div', { class: 'bd-mouth' });
  const prBody = h('div', { class: 'bd-pr-body', 'aria-hidden': 'true' }, mouth);
  const tools = ix.firstRequest && ix.firstRequest.tools.length ? ix.firstRequest.tools.map(t => t.name).join(', ') : 'no tools offered';
  const printer = h('section', { class: 'bd-station bd-printer', 'data-station': 'tool', 'data-printer': '', 'aria-label': 'Tool' },
    plate('Tool', tools, ...metricsFor('tool', id => (id === 'tool_calls' ? 'calls' : defLabel(id)))),
    prBody, prDisplay);
  const stations = [pad, rackCol, slot, printer];

  // A metric with no plate is shown here, never dropped.
  const extra = plates.extra.length
    ? h('div', { class: 'bd-readouts', 'aria-label': 'Other readouts' }, ...plates.extra.map(id => metric(id, defLabel(id))))
    : null;

  const fly = h('div', { class: 'bd-fly', 'aria-hidden': 'true' });
  const board = h('div', { class: 'bd-board', 'data-board': '' }, pad, rackCol, lamp, slot, printer, extra, fly);
  const view = h('div', { class: 'bd-view' }, board);
  el.append(view);

  // ---- strips ----
  function setFlip(id, focusId) {
    flipped = id;
    for (const [sid, s] of strips) {
      const on = sid === id;
      s.li.toggleAttribute('data-flipped', on);
      s.front.setAttribute('aria-expanded', String(on));
      s.back.inert = !on;
      s.front.inert = on;
    }
    const s = focusId ? strips.get(focusId) : null;
    if (s) (id ? s.turn : s.front).focus({ preventScroll: true });
  }

  function makeStrip(b) {
    const backId = `bd${++uid}`;
    const front = face('button', b, {
      type: 'button', 'aria-expanded': 'false', 'aria-controls': backId, 'aria-describedby': backId + 't',
      'aria-label': `${KIND_NAME[b.kind]} strip, ${b.label}, ${fmtInt(b.tokens)} tokens est., step ${b.step}. Turn over for its fields`,
      onclick: () => setFlip(b.id, b.id),
    });
    const newTag = h('span', { class: 'bd-new' }, 'new');
    const note = h('span', { class: 'bd-note', id: backId + 't' }, blockText(ix, b));
    const fields = h('dl', { class: 'bd-fields' });
    const turn = h('button', { type: 'button', class: 'bd-turn', onclick: () => setFlip(null, b.id) }, 'Turn back');
    const back = h('div', {
      class: 'bd-back', id: backId, role: 'group', 'aria-label': `Fields of ${b.label}`,
      onkeydown: (e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        setFlip(null, b.id);
      },
    }, fields, turn);
    back.inert = true;
    const li = h('li', { class: 'bd-strip', 'data-strip': b.id, 'data-kind': b.kind },
      h('div', { class: 'bd-slab' }, front, back, note, h('span', { class: 'bd-edge' })), newTag);
    return { li, front, back, fields, turn };
  }

  function fillFields(s, b) {
    const hit = ix.events.get(b.id);
    const stepSnap = run.steps[b.step - 1];
    const rows = [
      ['block', b.id], ['kind', `${b.code} · ${KIND_NAME[b.kind]}`],
      ['tokens', `${fmtInt(b.tokens)} est.`], ['cached', b.cached ? 'yes' : 'no'],
      ['event', hit ? hit.event.type : 'run.start'], ['step', `${b.step} · ${stepSnap ? stepSnap.name : ''}`],
    ];
    s.fields.replaceChildren(...rows.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))));
  }

  // The rack shows the newest strips up to its cap; a row above them counts the rest.
  const narrow = typeof matchMedia === 'function' ? matchMedia(NARROW) : null;

  function syncRack(all) {
    const view = rackView(all, narrow && narrow.matches ? RACK_MAX.narrow : RACK_MAX.wide);
    const blocks = view.shown;
    more.textContent = rackMoreText(view.hidden);
    more.hidden = !view.hidden;
    const keep = new Set(blocks.map(b => b.id));
    let lost = false;
    for (const [id, s] of strips) {
      if (keep.has(id)) continue;
      if (typeof document !== 'undefined' && s.li.contains(document.activeElement)) lost = true;
      s.li.remove();
      strips.delete(id);
      if (flipped === id) flipped = null;
    }
    if (lost) rack.focus({ preventScroll: true });
    blocks.forEach((b, i) => {
      let s = strips.get(b.id);
      if (!s) {
        s = makeStrip(b);
        strips.set(b.id, s);
      }
      fillFields(s, b);
      s.li.toggleAttribute('data-new', b.isNew);
      // The first child is the row of hidden strips.
      if (rack.children[i + 1] !== s.li) rack.insertBefore(s.li, rack.children[i + 1] || null);
    });
    // Focus in a strip that left went to the rack above; a turned-over strip that remains stays over.
    setFlip(flipped, null);
  }

  // ---- slot: the copied bundle, scaled to the run's largest window ----
  const scale = () => slotScale(well.clientHeight, ix.max);

  function slicesInto(target, blocks, k) {
    const hs = sliceHeights(blocks, k);
    target.replaceChildren(...blocks.map((b, i) => h('span', {
      class: 'bd-slice', 'data-kind': b.kind, 'data-slice': b.id, style: `height:${hs[i]}px`,
    })));
  }

  function renderSlot(st) {
    const k = scale();
    slicesInto(bundle, st.reading ? st.reading.slices : [], k);
    ticks.replaceChildren(...tickMarks(st.blocks, st.ticks, k).map(m => h('span', { class: 'bd-tick', style: `bottom:${m.bottom}px` },
      h('span', { class: 'bd-tick-l' }, m.label))));
  }

  // The bundle's heights follow the well, which changes with the layout, not the step.
  let sizer = null;
  if (typeof ResizeObserver === 'function') {
    sizer = new ResizeObserver(() => { if (state) renderSlot(state); });
    sizer.observe(well);
  }

  // Crossing the narrow width changes the cap: the current step is set again, with no motion.
  const onNarrow = () => {
    if (!state) return;
    cancelAll();
    setState(state);
  };
  if (narrow) narrow.addEventListener('change', onNarrow);

  // ---- final state ----
  function setMetrics(snap, animate) {
    const before = snap.index > 0 ? run.steps[snap.index - 1].metrics : {};
    for (const [id, m] of metricEls) {
      const val = snap.metrics[id];
      const text = fmtMetric(val, m.format);
      const old = m.value.textContent;
      m.value.textContent = text;
      const changed = snap.changedMetrics.includes(id);
      m.node.toggleAttribute('data-changed', changed);
      m.delta.textContent = metricDelta(val, before[id], m.format, changed);
      if (!animate || !old || old === text) continue;
      // The old value, struck through, fades in one beat; it is never a hook.
      const was = h('span', { class: 'bd-was', 'aria-hidden': 'true' }, old);
      m.num.append(was);
      const a = was.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520 / speed, easing: 'ease-out', fill: 'forwards' });
      motion.push({ a, el: was });
      a.onfinish = () => was.remove();
    }
  }

  function setState(st) {
    syncRack(st.blocks);

    foot.replaceChildren();
    if (st.runEnd) {
      foot.append(h('div', { class: 'bd-strip bd-end', 'data-run-end': st.runEnd.eventId, 'data-kind': 'system' },
        h('div', { class: 'bd-slab' },
          h('span', { class: 'bd-front' }, band(CODE.system),
            h('span', { class: 'bd-end-text' }, `RUN END · ${plural(st.runEnd.turns, 'TURN').toUpperCase()}`),
            h('span', { class: 'bd-step' }, st.runEnd.reason)),
          h('span', { class: 'bd-edge' }))));
    }

    lamp.setAttribute('data-lamp', st.lamp);
    lampVh.textContent = lampText(st);

    const words = slotText(st);
    slot.setAttribute('data-slot', words.slot);
    slotLabel.textContent = words.label;
    slotSub.textContent = words.sub;
    slotNote.textContent = words.note || '';
    slotNote.hidden = !words.note;
    slotVh.textContent = st.ticks.length ? `Earlier bundles: ${st.ticks.map(fmtInt).join(', ')} tokens est.` : '';
    renderSlot(st);

    prName.textContent = st.printer ? st.printer.name : 'idle';
    prArgs.textContent = st.printer ? st.printer.args : '';
    printer.toggleAttribute('data-ran', Boolean(st.printer));

    padSurface.replaceChildren();
    if (st.delivered) {
      padSurface.append(h('div', { class: 'bd-delivered', 'data-delivered': st.delivered.eventId, 'data-kind': 'model' },
        band(CODE.model), h('span', { class: 'bd-d-text' }, st.delivered.text)));
    }
  }

  // ---- motion ----
  // Offsets within the board, which is the motion's frame.
  function pos(node) {
    let x = 0;
    let y = 0;
    for (let n = node; n && n !== board; n = n.offsetParent) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    return { x, y, w: node.offsetWidth, h: node.offsetHeight };
  }

  function anim(node, frames, dur, delay, fill = 'backwards') {
    const a = node.animate(frames, { duration: dur / speed, delay: delay / speed, easing: 'linear', fill });
    motion.push({ a });
    return a;
  }

  // A ghost lives in the fly layer, unseen until its animation runs, and is gone after.
  function ghost(node, at, frames, dur, delay) {
    node.classList.add('bd-ghost');
    node.style.cssText += `;left:${at.x}px;top:${at.y}px;width:${at.w}px;height:${at.h}px`;
    fly.append(node);
    const a = node.animate(frames, { duration: dur / speed, delay: delay / speed, easing: 'linear', fill: 'forwards' });
    motion.push({ a, el: node });
    a.onfinish = () => node.remove();
    return a;
  }

  // A rack strip arrives from point `from`, scaled `s0` there: a lift, the travel, a settle.
  function arrive(li, from, delay, dur, s0) {
    const to = pos(li);
    const dx = from.x - to.x;
    const dy = from.y - to.y;
    anim(li, [
      ease({ transform: `translate3d(${dx}px,${dy}px,0) scale(${s0[0]},${s0[1]})` }),
      ease({ offset: 0.3, transform: `translate3d(${dx}px,${dy - 6}px,22px) scale(${Math.max(0.45, s0[0])})` }),
      ease({ offset: 0.84, transform: 'translate3d(0,0,10px) scale(1)' }),
      ease({ offset: 0.93, transform: 'translate3d(0,0,-2px)' }),
      { transform: 'none' }], dur, delay);
  }

  function drop(node, delay) {
    anim(node, [
      ease({ transform: 'translate3d(0,-10px,46px)' }),
      ease({ offset: 0.82, transform: 'translate3d(0,0,-2px)' }),
      { transform: 'none' }], 560, delay);
  }

  // A ghost copy of strip `b` flies from its place to the box `to`, shrinking to `s`.
  function fling(b, to, s, dur, delay) {
    const s0 = strips.get(b.id);
    if (!s0) return;
    const p = pos(s0.li);
    const dx = to.x - p.x;
    const dy = to.y - p.y;
    ghost(ghostStrip(b), p, [
      ease({ opacity: 1, transform: 'none' }),
      ease({ opacity: 1, offset: 0.25, transform: 'translate3d(0,0,26px)' }),
      ease({ opacity: 1, offset: 0.85, transform: `translate3d(${dx}px,${dy}px,12px) scale(${s})` }),
      { opacity: 0, transform: `translate3d(${dx}px,${dy}px,0) scale(${s})` }], dur, delay);
  }

  function play(snap, st) {
    const k = scale();
    const bp = pos(bundle);
    const wp = pos(well);
    const slotMouth = { x: wp.x - 24, y: wp.y + wp.h * 0.35 };
    let t = 0;
    let slotFrom = 0;   // when, within this step, a bundle went into the slot
    for (const e of snap.events) {
      const id = 'e' + e.seq;
      const s = strips.get(id);
      if (e.type === 'run.start') {
        ['system', 'tools'].forEach((bid, i) => { if (strips.has(bid)) drop(strips.get(bid).li, t + i * 90); });
        t += 640;
      } else if (e.type === 'user.message') {
        const p = pos(padSurface);
        if (s) arrive(s.li, { x: p.x + 6, y: p.y + 10 }, t, 1000, [0.05, 0.4]);
        t += 1000;
      } else if (e.type === 'model.request') {
        const req = st.requests.find(q => q.eventId === id);
        const blocks = req ? bundleOf(st.blocks, req.tokens).slices.filter(b => strips.has(b.id)) : [];
        if (!blocks.length) continue;
        // The bundle's strips lift together, travel to the slot and shrink to their token height.
        const r0 = pos(strips.get(blocks[0].id).li);
        const rl = pos(strips.get(blocks[blocks.length - 1].id).li);
        const gh = rl.y + rl.h - r0.y;
        const group = h('div', { class: 'bd-g-bundle' });
        for (const b of blocks) {
          const p = pos(strips.get(b.id).li);
          const g = ghostStrip(b);
          g.style.cssText = `left:0;top:${p.y - r0.y}px;width:${p.w}px;height:${p.h}px;opacity:1`;
          group.append(g);
        }
        const th = Math.max(6, stackHeight(bundleOf(st.blocks, req.tokens).slices, k));
        const dx = bp.x - r0.x;
        const dy = bp.y + bp.h - th - r0.y;
        const sc = `scale(${(bp.w / r0.w).toFixed(3)},${(th / gh).toFixed(3)})`;
        ghost(group, { x: r0.x, y: r0.y, w: r0.w, h: gh }, [
          ease({ opacity: 1, transform: 'none' }),
          ease({ opacity: 1, offset: 0.26, transform: 'translate3d(10px,-8px,30px)' }),
          ease({ opacity: 1, offset: 0.9, transform: `translate3d(${dx}px,${dy}px,8px) ${sc}` }),
          { opacity: 0, transform: `translate3d(${dx}px,${dy}px,0) ${sc}` }], 1100, t);
        if (st.reading && st.reading.eventId === id) {
          anim(bundle, [{ opacity: 0 }, { opacity: 1 }], 220, t + 980);
          anim(slotLabel, [{ opacity: 0 }, { opacity: 1 }], 220, t + 980);
        }
        slotFrom = t + 990;
        t += 1150;
      } else if (e.type === 'model.response') {
        if (s) arrive(s.li, slotMouth, t, 900, [0.5, 0.5]);
        // The bundle read for this reply leaves the slot: the model keeps nothing.
        const req = st.requests.filter(q => seqOf(q.eventId) < e.seq).pop();
        if (req && slotFrom) {
          const wipe = h('div', { class: 'bd-bundle bd-g-wipe' });
          slicesInto(wipe, bundleOf(st.blocks, req.tokens).slices, k);
          const span = t + 1300 - slotFrom;
          ghost(wipe, bp, [{ opacity: 1, transform: 'none' }, ease({ opacity: 1, offset: (t + 880 - slotFrom) / span, transform: 'none' }),
            { opacity: 0, transform: 'translateY(34px)' }], span, slotFrom);
        }
        anim(slotLabel, [{ opacity: 0 }, { opacity: 1 }], 200, t + 900);
        slotFrom = 0;
        t += 1320;
      } else if (e.type === 'tool.call') {
        const b = st.blocks.find(x => x.id === ix.callBlock.get(e.id));
        const m = pos(mouth);
        if (b) fling(b, { x: m.x + m.w / 2 - 60, y: m.y - 22 }, 0.55, 950, t);
        anim(prDisplay, [{ opacity: 0 }, { opacity: 1 }], 200, t + 800);
        anim(prBody, [{ transform: 'none' }, { transform: 'translateY(1.5px)' }, { transform: 'none' }], 140, t + 820);
        t += 980;
      } else if (e.type === 'tool.result') {
        const m = pos(mouth);
        if (s) arrive(s.li, { x: m.x + m.w / 2 - s.li.offsetWidth * 0.275, y: m.y }, t, 1000, [0.55, 0.06]);
        t += 1000;
      } else if (e.type === 'assistant.deliver') {
        const reply = st.blocks.filter(b => b.kind === 'model').pop();
        const d = pos(padSurface);
        if (reply) fling(reply, d, Math.min(1, d.w / Math.max(1, rack.clientWidth)), 1000, t);
        const card = padSurface.firstElementChild;
        if (card) anim(card, [{ opacity: 0 }, { opacity: 1 }], 260, t + 880);
        t += 1100;
      } else if (e.type === 'run.end') {
        const end = foot.firstElementChild;
        if (end) {
          anim(end, [ease({ opacity: 0, transform: 'translate3d(0,-10px,46px)' }),
            ease({ opacity: 1, offset: 0.82, transform: 'translate3d(0,0,-2px)' }), { opacity: 1, transform: 'none' }], 600, t);
        }
        t += 600;
      }
    }
  }

  function cancelAll() {
    for (const m of motion) {
      m.a.cancel();
      if (m.el) m.el.remove();
    }
    motion.length = 0;
    fly.replaceChildren();
  }

  return {
    apply(prev, snap, opts = {}) {
      cancelAll();
      speed = opts.speed > 0 ? opts.speed : 1;
      const animate = Boolean(opts.animate) && !opts.reduced;
      state = boardState(ix, snap);
      setState(state);
      setMetrics(snap, animate);
      const lit = activeStations(snap);
      for (const s of stations) s.toggleAttribute('data-lit', lit.has(s.getAttribute('data-station')));
      board.setAttribute('data-step', String(state.step));
      if (animate) play(snap, state);
    },
    destroy() {
      cancelAll();
      if (sizer) sizer.disconnect();
      if (narrow) narrow.removeEventListener('change', onNarrow);
      view.remove();
      strips.clear();
    },
  };
}
