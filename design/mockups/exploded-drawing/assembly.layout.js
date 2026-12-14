// Pure layout for the "assembly" stage: numbers and strings from a Run or a StepSnap.
// No DOM. Sheet units are SVG user units on a 960 x 600 drawing sheet.

export const SHEET = { w: 960, h: 600 };
const C = Math.cos(Math.PI / 6);
const S = 0.5;

// Axonometric (isometric) projection: x runs right-down, y left-down, z up.
export function iso(x, y, z = 0) {
  return [(x - y) * C, (x + y) * S - z];
}

export const PLATE = { w: 120, d: 76, k: 0.42, min: 5, gap: 16 };
export const BENCH = { x: 300, y: 404 };            // screen point of the stack's back corner at z = 0
export const YOU = { x: 92, y: 236 };
export const HOUSING = { x: 616, y: 96, w: 196, h: 168, wall: 16, mouthY: 156, mouthH: 52 };
export const TOOL = { x: 664, y: 432 };
export const DETAIL = { cx: 846, cy: 432, r: 82 };
const BALLOON_X = 168;
const BALLOON_GAP = 23;

export function thickness(tokens) {
  return Math.max(PLATE.min, Math.round(tokens * PLATE.k * 10) / 10);
}

function pts(list, ox = 0, oy = 0) {
  return list.map(([x, y]) => (ox + x).toFixed(1) + ',' + (oy + y).toFixed(1)).join(' ');
}

// The three visible faces of a slab with its bottom at z = 0, relative to (0, 0).
export function slabFaces(w, d, t) {
  const p = (x, y, z) => iso(x, y, z);
  return {
    top: pts([p(0, 0, t), p(w, 0, t), p(w, d, t), p(0, d, t)]),
    left: pts([p(0, d, 0), p(w, d, 0), p(w, d, t), p(0, d, t)]),
    right: pts([p(w, 0, 0), p(w, d, 0), p(w, d, t), p(w, 0, t)]),
  };
}

// A drafting break line (zigzag) across the plate's front-left face, a little past its edges.
export function breakLine(t) {
  const a = iso(PLATE.w * 0.52, PLATE.d, -3);
  const b = iso(PLATE.w * 0.52, PLATE.d, t + 3);
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  return `M${(a[0] - 4).toFixed(1)} ${a[1].toFixed(1)} L${(mx - 5).toFixed(1)} ${(my + 2).toFixed(1)} ` +
    `L${(mx + 5).toFixed(1)} ${(my - 2).toFixed(1)} L${(b[0] + 4).toFixed(1)} ${b[1].toFixed(1)}`;
}

// Plates bottom-up in window order, each with its height z in both views, and the
// balloon positions (items numbered from 1, as in the parts list).
export function layoutPlates(blocks, exploded) {
  let zc = 0;
  let ze = 0;
  const plates = blocks.map((b, i) => {
    const t = thickness(b.tokens);
    const plate = { id: b.id, kind: b.kind, label: b.label, tokens: b.tokens, item: i + 1, t, zc, ze };
    zc += t;
    ze += t + PLATE.gap;
    return plate;
  });
  const attach = (pl, z) => {
    const [x, y] = iso(PLATE.w * 0.12, PLATE.d, z + pl.t / 2);
    return [BENCH.x + x, BENCH.y + y];
  };
  // Collapsed balloons: ideal height at the attach point, pushed apart bottom-up.
  let floor = Infinity;
  const bc = [];
  for (let i = 0; i < plates.length; i += 1) {
    const ideal = attach(plates[i], plates[i].zc)[1];
    const y = Math.min(ideal, floor - BALLOON_GAP);
    bc.push(y);
    floor = y;
  }
  for (const [i, pl] of plates.entries()) {
    pl.z = exploded ? pl.ze : pl.zc;
    pl.attach = { c: attach(pl, pl.zc), e: attach(pl, pl.ze) };
    pl.balloon = { x: BALLOON_X, c: bc[i], e: attach(pl, pl.ze)[1] };
  }
  return { plates, height: exploded ? ze - PLATE.gap : zc };
}

// Screen point of the top of the stack (where an arriving plate seats).
export function stackTop(height) {
  const [x, y] = iso(PLATE.w / 2, PLATE.d / 2, height);
  return [BENCH.x + x, BENCH.y + y];
}

// Every request so far (rows of the ledger that go to the model), oldest first.
export function requests(snap) {
  return snap.ledger.filter(r => r.to === 'model').map((r, i) => ({ eventId: r.eventId, step: r.step, tokens: r.tokens, n: i }));
}

// A horizontal dimension line per request, stacked upward, newest highest.
export function dimension(n) {
  const y = 74 - n * 15;
  return { x1: BENCH.x + 20, x2: HOUSING.x, y, tx: (BENCH.x + 20 + HOUSING.x) / 2 };
}

// This step's messages, in order.
export function stepMessages(snap) {
  return snap.sequence.messages.filter(m => m.step === snap.index + 1);
}

// The housing holds a copy of the window only while a request is out: the step's last
// message went to the model.
export function housingLoad(snap) {
  const msgs = stepMessages(snap);
  const last = msgs[msgs.length - 1];
  if (!last || last.to !== 'model') return null;
  const req = snap.ledger.find(r => r.eventId === last.eventId);
  return { eventId: last.eventId, label: last.label, tokens: req ? req.tokens : snap.window.total };
}

// Detail B is open on the step the tool runs: the call that went in and the plate that came out.
export function detailView(snap) {
  const msgs = stepMessages(snap);
  const out = [...msgs].reverse().find(m => m.from === 'tool');
  if (!out) return null;
  const inn = [...msgs].reverse().find(m => m.to === 'tool');
  const block = snap.window.blocks.find(b => b.id === out.eventId) || null;
  return { call: inn ? inn.label : '', block, kind: out.kind };
}

// Title-block stamps, read from the events of every step up to this one.
export function stamps(run, index) {
  let stop = null;
  let end = null;
  for (const s of run.steps.slice(0, index + 1)) {
    for (const e of s.events) {
      if (e.type === 'model.response') stop = e.stop;
      if (e.type === 'run.end') end = e;
    }
  }
  return {
    stop: stop && stop !== 'tool_call' ? 'stop: ' + stop : null,
    end: end ? (end.reason === 'end' ? 'run complete' : 'run ended: ' + end.reason) + ' · ' + end.turns + (end.turns === 1 ? ' turn' : ' turns') : null,
  };
}

// The block each event appended, and the first output line of each tool error.
export function eventNotes(run) {
  const notes = {};
  for (const s of run.steps) {
    for (const e of s.events) {
      if (e.type === 'tool.result' && e.ok === false) notes['e' + e.seq] = String(e.output).split('\n')[0].slice(0, 44);
    }
  }
  return notes;
}

const REGION = {
  user: { x: 36, y: 150, w: 170, h: 170 },
  harness: { x: 140, y: 96, w: 360, h: 470 },
  model: { x: 560, y: 20, w: 290, h: 270 },
  tool: { x: 560, y: 330, w: 380, h: 220 },
};
// On a narrow portrait viewport the camera frames one actor: where the step's work lands.
const NARROW = {
  user: { x: 30, y: 110, w: 470, h: 450 },
  harness: { x: 110, y: 80, w: 400, h: 490 },
  model: { x: 450, y: 16, w: 420, h: 300 },
  tool: { x: 560, y: 300, w: 380, h: 260 },
};
export const NARROW_VIEW = { w: 480, h: 560 };

function fit(r, view, max) {
  const s = Math.min(view.w / r.w, view.h / r.h, max);
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  return { s: +s.toFixed(3), tx: +(view.w / 2 - s * cx).toFixed(1), ty: +(view.h / 2 - s * cy).toFixed(1) };
}

// The camera frames the actors in this step's messages. Wide: `pull` 0 shows the whole
// sheet, 1 frames the actors tightly. Narrow: one actor in a portrait view.
// Returns {s, tx, ty} for translate + scale.
export function camera(snap, pull, narrow = false) {
  const msgs = stepMessages(snap);
  if (narrow) {
    let a = 'harness';
    if (msgs.some(m => m.to === 'tool' || m.from === 'tool')) a = 'tool';
    else if (msgs.length) a = msgs[msgs.length - 1].to;
    return fit(NARROW[a] || NARROW.harness, NARROW_VIEW, 1.6);
  }
  const actors = new Set();
  for (const m of msgs) { actors.add(m.from); actors.add(m.to); }
  let r = { x: 0, y: 0, w: SHEET.w, h: SHEET.h };
  if (actors.size) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const a of actors) {
      const g = REGION[a];
      if (!g) continue;
      x1 = Math.min(x1, g.x); y1 = Math.min(y1, g.y);
      x2 = Math.max(x2, g.x + g.w); y2 = Math.max(y2, g.y + g.h);
    }
    if (x1 < Infinity) {
      const lerp = (a, b) => a + (b - a) * pull;
      r = { x: lerp(0, x1), y: lerp(0, y1), w: lerp(SHEET.w, x2 - x1), h: lerp(SHEET.h, y2 - y1) };
    }
  }
  return fit(r, SHEET, 4);
}

// Block ids this step appended, and the step that added each block (for the parts list).
export function newBlockIds(snap) {
  const ids = new Set();
  for (const e of snap.events) {
    if (e.type === 'run.start') { ids.add('system'); ids.add('tools'); } else ids.add('e' + e.seq);
  }
  return ids;
}

export function addedAt(snap, id) {
  const row = snap.ledger.find(r => r.eventId === id);
  return row ? row.step : 1;
}

export function actorPoint(actor, height) {
  if (actor === 'user') return [YOU.x, YOU.y - 20];
  if (actor === 'model') return [HOUSING.x + 6, HOUSING.mouthY + HOUSING.mouthH / 2];
  if (actor === 'tool') return [TOOL.x + 10, TOOL.y - 52];
  return stackTop(height);
}
