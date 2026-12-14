// Pure layout for the Machine Room stage: scene geometry in floor units, tile heights,
// what each station shows for a snapshot, and the camera frame. No DOM.

import { iso, boundsOf } from './iso.js';

// Floor units. x runs to screen lower right, y to screen lower left, z up.
export const GEO = {
  floor: { x: 0, y: -0.5, z: -0.5, w: 22, d: 18, h: 0.5 },
  walls: [
    { x: -0.4, y: -0.9, z: -0.5, w: 22.4, d: 0.4, h: 2.3 },
    { x: -0.4, y: -0.5, z: -0.5, w: 0.4, d: 18, h: 2.3 },
  ],
  desk: { x: 1, y: 7, w: 3, d: 3, h: 1.6 },
  monitor: { x: 1.3, y: 7.6, z: 1.6, w: 0.35, d: 1.8, h: 1.15 },
  bench: { x: 7, y: 8, w: 10, d: 2.6, h: 1.3 },
  tray: { x: 8, y: 8.3, z: 1.3, w: 3.2, d: 2, h: 0.12 },
  stack: { x: 8.4, y: 8.6, z: 1.42, w: 2.4, d: 1.4 },
  booth: { x: 14.5, y: 0.3, w: 4, d: 3.2, h: 5.2 },
  boothX: 16.5,
  cabinet: { x: 18.4, y: 10.4, w: 2.8, d: 2.6, h: 2.8 },
  drawerX: [18.65, 20.95],
  drawers: [[1.95, 2.6], [1.1, 1.75], [0.25, 0.9]],
  post: { x: 17.6, y: 4.6, w: 0.3, d: 0.3, h: 1.9 },
  plaque: { x: 20.3, y: 3.6, step: 1.8, w: 0.7, d: 0.7, k: 0.5 },
  tracks: [
    [4, 8.65, 7, 9.35],
    [16.15, 3.5, 16.85, 8],
    [17, 8.95, 17.9, 9.65],
    [17.55, 9.65, 18.25, 14.35],
    [18.25, 13.65, 21, 14.35],
  ],
};

export const TOKEN_UNIT = 0.021; // floor units of height per token
export const MIN_TILE = 0.3;     // the smallest tile, so a 7-token block stays visible

export function tileHeight(tokens) {
  return Math.max(MIN_TILE, (Number(tokens) || 0) * TOKEN_UNIT);
}

// Tiles of the window stack, bottom first.
export function stackLayout(blocks) {
  let z = 0;
  return blocks.map(b => {
    const h = tileHeight(b.tokens);
    const t = { id: b.id, kind: b.kind, label: b.label, tokens: b.tokens, z, h };
    z += h;
    return t;
  });
}

export function stackHeight(blocks) {
  return blocks.reduce((s, b) => s + tileHeight(b.tokens), 0);
}

// The blocks a request carried: the leading blocks whose tokens add up to tokens_in.
export function requestBlocks(blocks, tokensIn) {
  let sum = 0;
  for (let i = 0; i < blocks.length; i++) {
    sum += blocks[i].tokens || 0;
    if (sum === tokensIn) return blocks.slice(0, i + 1);
    if (sum > tokensIn) break;
  }
  return blocks.slice();
}

// seq -> event, and seq -> step index, for the whole run.
export function indexEvents(run) {
  const bySeq = new Map();
  run.steps.forEach((s, i) => s.events.forEach(e => bySeq.set(e.seq, { event: e, step: i })));
  return bySeq;
}

function seqOf(eventId) {
  return Number(String(eventId).slice(1));
}

// Every model request up to and including this snapshot, with the stack it carried.
export function requestsUpTo(run, snap, bySeq) {
  return snap.sequence.messages
    .filter(m => m.kind === 'transport' && m.to === 'model')
    .map(m => {
      const hit = bySeq.get(seqOf(m.eventId));
      const tokens = hit ? hit.event.tokens_in : 0;
      const blocks = hit ? requestBlocks(run.steps[hit.step].window.blocks, tokens) : [];
      return { eventId: m.eventId, step: m.step, tokens, blocks, height: stackHeight(blocks) };
    });
}

// What every station shows for this snapshot. Reads only snap + the run's own events.
export function stationState(run, snap, bySeq) {
  const msgs = snap.sequence.messages;
  const now = snap.index + 1;
  const modelMsgs = msgs.filter(m => m.to === 'model' || m.from === 'model');
  const lastModel = modelMsgs[modelMsgs.length - 1] || null;
  const lastReply = msgs.filter(m => m.from === 'model').pop() || null;
  const calls = msgs.filter(m => m.from === 'harness' && m.to === 'tool');
  const nowCall = calls.filter(m => m.step === now).pop() || null;
  const nowResult = nowCall ? msgs.find(m => m.from === 'tool' && m.step === now && seqOf(m.eventId) > seqOf(nowCall.eventId)) || null : null;
  const deliver = msgs.filter(m => m.to === 'user').pop() || null;
  const requests = requestsUpTo(run, snap, bySeq);
  const holding = lastModel && lastModel.to === 'model' ? requests[requests.length - 1] : null;

  let drawer = null;
  if (nowCall) {
    const ev = bySeq.get(seqOf(nowCall.eventId));
    const args = ev ? ev.event.args || {} : {};
    drawer = {
      eventId: nowCall.eventId,
      slot: (calls.indexOf(nowCall)) % GEO.drawers.length,
      text: ev ? ev.event.name + ' ' + (args.path || '') : nowCall.label,
      resultKind: nowResult ? nowResult.kind : null,
    };
  }

  let runEnd = null;
  for (let i = 0; i <= snap.index; i++) {
    for (const e of run.steps[i].events) if (e.type === 'run.end') runEnd = e;
  }

  return {
    booth: holding ? { state: 'holding', eventId: holding.eventId, tokens: holding.tokens } : { state: 'empty' },
    signal: lastReply && lastReply.kind === 'model' ? { state: 'stop', eventId: lastReply.eventId } : { state: 'loop', eventId: lastReply ? lastReply.eventId : null },
    drawer,
    desk: deliver ? { eventId: deliver.eventId, label: deliver.label } : null,
    requests,
    runEnd: runEnd ? { text: runEnd.reason + ' · ' + runEnd.turns + ' turns' } : null,
  };
}

// The short text a tool error carries, from its own output ("no such file: x" -> "no such file").
export function errorText(event) {
  const out = event && typeof event.output === 'string' ? event.output : '';
  const head = out.split(':')[0].trim();
  return head || 'error';
}

// Actors a step's events touch, in the vocabulary of eventActors.
export function stepActors(events, actorsOf) {
  const set = new Set();
  for (const e of events) {
    const a = actorsOf(e);
    if (a) { set.add(a.from); set.add(a.to); }
  }
  if (!set.size) set.add('harness');
  return set;
}

// Screen boxes that each actor occupies, given the current stack and plaque.
export function actorBoxes(stackH, plaqueCount) {
  const G = GEO;
  const plaque = plaqueCount
    ? [{ x: G.plaque.x, y: G.plaque.y - 0.6, w: 1.6, d: G.plaque.step * plaqueCount + 0.6, h: 3.4 }]
    : [];
  return {
    user: [G.desk, { ...G.monitor, h: G.monitor.h + 1.6 }],
    harness: [G.bench, { ...G.stack, w: 5.6, h: stackH + 1.2, z: G.stack.z }, { x: 8, y: 11.4, w: 1.6, d: 1.2, h: 0 }],
    model: [{ ...G.booth, h: G.booth.h + 2.0 }, G.post, ...plaque],
    tool: [G.cabinet, { x: 17.5, y: 13, w: 3.8, d: 2.6, h: 3.4 }],
  };
}

// Camera: fit the actors' boxes into the viewport, with padding and a minimum frame
// width so it never zooms in too far. Returns translate and scale for the camera group.
export function frameFor(actors, boxes, vw, vh, { pad = 28, minWidth = 380, maxScale = 1.6 } = {}) {
  const list = [];
  for (const a of actors) if (boxes[a]) list.push(...boxes[a]);
  const b = boundsOf(list);
  let w = b.x1 - b.x0, h = b.y1 - b.y0;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  w = Math.max(w, minWidth);
  const s = Math.min(maxScale, (vw - 2 * pad) / w, (vh - 2 * pad) / h);
  return { s, tx: vw / 2 - s * cx, ty: vh / 2 - s * cy };
}

// Spread label baselines so they never overlap: keep order, push apart by gap.
export function spreadLabels(ys, gap, extra = []) {
  const out = ys.slice();
  for (let i = 1; i < out.length; i++) {
    const g = gap + (extra[i] || 0);
    if (out[i - 1] - out[i] < g) out[i] = out[i - 1] - g; // tiles go up the screen
  }
  return out;
}

// Track waypoints, in floor units, for each kind of trip. topZ is the stack's top.
export function route(kind, topZ, extra = {}) {
  const S = GEO.stack;
  const trayTop = [S.x + S.w / 2, S.y + S.d / 2, S.z + topZ];
  switch (kind) {
    case 'desk-tray': return [[2.6, 8.4, 1.75], [4.3, 9, 0.05], [6.6, 9, 0.05], [7.4, 9.1, 1.4], [trayTop[0], trayTop[1], trayTop[2] + 1.2], trayTop];
    case 'tray-desk': return [trayTop, [7.4, 9.1, 1.4], [6.6, 9, 0.05], [4.3, 9, 0.05], [2.6, 8.6, 1.75]];
    case 'tray-booth': return [[trayTop[0], trayTop[1], S.z], [trayTop[0], trayTop[1], S.z + 1.3], [16.5, 7.9, 1.7], [16.5, 6.4, 0.05], [16.5, 4.2, 0.05], [16.5, 3.55, 0.3]];
    case 'booth-tray': return [[16.5, 3.55, 0.3], [16.5, 4.4, 0.05], [16.5, 6.6, 0.05], [16.5, 7.9, 1.7], [trayTop[0], trayTop[1], trayTop[2] + 1.2], trayTop];
    case 'tray-cabinet': return [trayTop, [16.6, 9.3, 1.5], [17.4, 9.3, 0.05], [17.9, 9.3, 0.05], [17.9, 14, 0.05], [19.8, 14, 0.05], [19.8, 13.35, extra.z || 1]];
    case 'cabinet-tray': return [[19.8, 13.35, extra.z || 1], [19.8, 14, 0.05], [17.9, 14, 0.05], [17.9, 9.3, 0.05], [17.4, 9.3, 0.05], [16.6, 9.3, 1.5], [trayTop[0], trayTop[1], trayTop[2] + 1.2], trayTop];
    default: return [trayTop];
  }
}

// Screen keyframe offsets for a trip, relative to where the travelling thing ends up.
export function routeOffsets(points, end) {
  const e = iso(end[0], end[1], end[2]);
  return points.map(p => {
    const q = iso(p[0], p[1], p[2]);
    return [q[0] - e[0], q[1] - e[1]];
  });
}

// Split a message text into pieces of about four characters, the token estimate's unit.
export function tokenPieces(text) {
  const s = String(text || '');
  const out = [];
  for (let i = 0; i < s.length; i += 4) out.push(s.slice(i, i + 4));
  return out;
}
