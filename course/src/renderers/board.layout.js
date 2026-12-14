// Strip Board layout: pure functions from a Run and a StepSnap to what the board shows. No DOM.
// Every strip is a snap.window.blocks entry; every bundle, tick, printer line and delivered
// answer comes from snap.sequence.messages or snap.ledger; the closing strip comes from the
// run's own run.end event. Nothing here invents an event or a number.

import { eventActors } from '../core/run.js';
import { fmtInt } from '../core/format.js';

export const CODE = Object.freeze({
  user: 'USR', model: 'MDL', 'tool-call': 'CALL', 'tool-result': 'RSLT', system: 'SYS', error: 'ERR',
});

export const KIND_NAME = Object.freeze({
  user: 'user', model: 'model', 'tool-call': 'tool call', 'tool-result': 'tool result',
  system: 'system', error: 'error',
});

export const STATIONS = Object.freeze(['you', 'window', 'model', 'tool']);

// The station each actor stands at: the harness keeps the context window.
const STATION_OF = { user: 'you', harness: 'window', model: 'model', tool: 'tool' };

function seqOf(eventId) {
  return Number(String(eventId).slice(1)) || 0;
}

function plural(n, word) {
  return `${fmtInt(n)} ${word}${n === 1 ? '' : 's'}`;
}

// Built once per run: event lookup, the step each block first appears in, the slot's scale.
export function indexRun(run) {
  const events = new Map();
  const firstStep = new Map();
  const callBlock = new Map();
  let firstRequest = null;
  let runEnd = null;
  let max = 1;
  run.steps.forEach((snap, i) => {
    for (const e of snap.events) {
      events.set('e' + e.seq, { event: e, step: i + 1 });
      if (e.type === 'model.request' && !firstRequest) firstRequest = e;
      if (e.type === 'model.response' && Array.isArray(e.tool_calls)) {
        for (const c of e.tool_calls) callBlock.set(c.id, 'e' + e.seq);
      }
      if (e.type === 'run.end' && !runEnd) runEnd = { event: e, step: i + 1 };
    }
    for (const b of snap.window.blocks) if (!firstStep.has(b.id)) firstStep.set(b.id, i + 1);
    max = Math.max(max, snap.window.total);
  });
  return { run, events, firstStep, callBlock, firstRequest, runEnd, max };
}

function callsText(calls) {
  return (calls || []).map(c => `${c.name} ${JSON.stringify(c.args)}`);
}

// The text printed on a strip, shown when it is lifted.
export function blockText(ix, block) {
  const req = ix.firstRequest;
  if (block.id === 'system') {
    const m = req && req.messages.find(x => x.role === 'system');
    return m ? m.text : block.label;
  }
  if (block.id === 'tools') {
    return req ? req.tools.map(t => `${t.name}: ${t.description}`).join('\n') : block.label;
  }
  const hit = ix.events.get(block.id);
  if (!hit) return block.label;
  const e = hit.event;
  switch (e.type) {
    case 'user.message': return e.text;
    case 'tool.result': return e.output;
    case 'model.response': return [e.text, ...callsText(e.tool_calls)].filter(Boolean).join('\n');
    default: return typeof e.text === 'string' && e.text ? e.text : block.label;
  }
}

// What a request's bundle held: the leading blocks up to and including the first whose running
// total reaches `tokens` (every block if the window holds less). `exact` is false when that total
// is not `tokens`, as a recorded or authored trace may give; the board then says its slices are
// not to scale.
export function bundleOf(blocks, tokens) {
  let sum = 0;
  const slices = [];
  for (const b of blocks) {
    if (sum >= tokens) break;
    slices.push(b);
    sum += b.tokens;
  }
  return { slices, exact: sum === tokens };
}

// Everything the board shows for one step.
export function boardState(ix, snap) {
  const step = snap.index + 1;
  const msgs = snap.sequence.messages;
  const blocks = snap.window.blocks.map(b => {
    const first = ix.firstStep.get(b.id) || step;
    return { id: b.id, kind: b.kind, label: b.label, tokens: b.tokens, cached: b.cached, code: CODE[b.kind], step: first, isNew: first === step };
  });

  const requests = snap.ledger
    .filter(r => r.from === 'harness' && r.to === 'model')
    .map(r => ({ eventId: r.eventId, tokens: r.tokens, step: r.step }));
  const responses = msgs.filter(m => m.from === 'model' && m.to === 'harness');
  const lastReq = requests.at(-1) || null;
  const lastResp = responses.at(-1) || null;
  const answered = lastReq && lastResp && seqOf(lastResp.eventId) > seqOf(lastReq.eventId);
  const reading = lastReq && !answered ? { ...lastReq, ...bundleOf(blocks, lastReq.tokens) } : null;

  const lastTool = msgs.filter(m => m.from === 'harness' && m.to === 'tool').at(-1) || null;
  let printer = null;
  if (lastTool) {
    const hit = ix.events.get(lastTool.eventId);
    const args = hit && hit.event.args ? Object.values(hit.event.args).join(' ') : '';
    printer = { eventId: lastTool.eventId, name: hit ? hit.event.name : lastTool.label, args };
  }

  const deliver = msgs.filter(m => m.from === 'harness' && m.to === 'user').at(-1) || null;
  let delivered = null;
  if (deliver) {
    const hit = ix.events.get(deliver.eventId);
    delivered = { eventId: deliver.eventId, text: hit ? hit.event.text : deliver.label };
  }

  const end = ix.runEnd && ix.runEnd.step <= step ? ix.runEnd.event : null;
  const runEnd = end ? { eventId: 'e' + end.seq, reason: end.reason, turns: end.turns } : null;
  // STOP once the run has ended, or when the last reply asked for no tool call and the model is
  // not reading a new request; otherwise the loop goes on.
  const lastAsked = lastResp !== null && lastResp.kind === 'tool-call';
  const lamp = runEnd || (!reading && lastResp !== null && !lastAsked) ? 'stop' : 'loop';

  return {
    step,
    total: snap.window.total,
    blocks,
    requests,
    reading,
    // Earlier requests are ticks on the slot's scale; the latest is read now or was read last.
    ticks: requests.slice(0, -1).map(r => r.tokens),
    lastRead: !reading && lastReq ? lastReq.tokens : null,
    lamp,
    printer,
    delivered,
    runEnd,
  };
}

// Which stations the step's events touch. The harness acts at the context window, which is
// also lit when no event of the step has actors.
export function activeStations(snap) {
  const on = new Set();
  for (const e of snap.events) {
    const a = eventActors(e);
    if (a) { on.add(STATION_OF[a.from]); on.add(STATION_OF[a.to]); }
  }
  if (!on.size) on.add('window');
  return on;
}

// Which plate shows each metric. A metric with no plate goes in `extra`, never dropped.
const PLATE_OF = { window_tokens: 'window', model_calls: 'model', tool_calls: 'tool' };

export function plateMetrics(metricsDef) {
  const out = { window: [], model: [], tool: [], extra: [] };
  for (const def of metricsDef) out[PLATE_OF[def.id] || 'extra'].push(def.id);
  return out;
}

// The newest `max` blocks in window order, and how many older ones are left out. A missing
// `max` means no cap.
export function rackView(blocks, max) {
  const cap = typeof max === 'number' && !Number.isNaN(max) ? max : blocks.length;
  const keep = Math.max(0, Math.min(blocks.length, cap));
  return { shown: blocks.slice(blocks.length - keep), hidden: blocks.length - keep };
}

// How many strips the rack shows: the newest 16 on a wide board, the newest 8 on a narrow one.
export const RACK_MAX = Object.freeze({ wide: 16, narrow: 8 });

// The row above a capped rack: how many older strips it leaves out.
export function rackMoreText(hidden) {
  return hidden > 0 ? `+${plural(hidden, 'earlier strip')}` : '';
}

// ---- The slot's well: every height it draws, in px ----
// The well pads its bundle 7 px top and bottom; slices are 1 px apart and never under 2 px.
const WELL_PAD = 7;
const SLICE_GAP = 1;
const SLICE_MIN = 2;

// Pixels per token: the run's largest window fills the well with 8 percent headroom.
export function slotScale(wellHeight, max) {
  return Math.max(60, wellHeight - 2 * WELL_PAD) / (Math.max(1, max) * 1.08);
}

// Each slice's drawn height, rounded as the board writes it.
export function sliceHeights(blocks, k) {
  return blocks.map(b => Number(Math.max(SLICE_MIN, b.tokens * k).toFixed(1)));
}

// The height of a stack of slices with its gaps.
export function stackHeight(blocks, k) {
  const hs = sliceHeights(blocks, k);
  return hs.reduce((a, b) => a + b, 0) + Math.max(0, hs.length - 1) * SLICE_GAP;
}

// Where each earlier request's tick stands above the well's floor: at the top of the slices
// its bundle would draw now, so a tick lines up with the bundle the model is reading. A
// request that no leading blocks add up to falls back to the plain scale.
export function tickMarks(blocks, ticks, k) {
  return ticks.map(n => {
    const b = bundleOf(blocks, n);
    const h = b.exact ? stackHeight(b.slices, k) : n * k;
    return { tokens: n, bottom: Number((WELL_PAD + h).toFixed(1)), label: `${fmtInt(n)} est.` };
  });
}

// A struck numeral's "+N": the change from the step before, for a changed whole-number metric.
export function metricDelta(value, before, format, changed) {
  if (!changed || format !== 'int' || typeof value !== 'number') return '';
  const d = value - (before || 0);
  return `${d >= 0 ? '+' : ''}${fmtInt(d)}`;
}

// The fields and text of one ledger row's message: what its turned-over view shows.
export function eventDetail(ix, row) {
  const hit = ix.events.get(row.eventId);
  const e = hit ? hit.event : null;
  let text = '';
  if (e && e.type === 'model.request') {
    text = `${plural(e.messages.length, 'message')} and ${plural(e.tools.length, 'tool definition')}, sent whole.`;
  } else if (e && e.type === 'tool.call') {
    text = `${e.name} ${JSON.stringify(e.args)}`;
  } else if (e && e.type === 'assistant.deliver') {
    text = e.text;
  } else if (e) {
    text = blockText(ix, { id: row.eventId, label: row.label });
  }
  const snap = ix.run.steps[row.step - 1];
  return {
    text,
    fields: [
      ['event', `${row.eventId} · ${e ? e.type : ''}`],
      ['kind', row.kind === 'transport' ? 'window copy' : `${CODE[row.kind]} · ${KIND_NAME[row.kind]}`],
      ['tokens', row.tokens === null ? 'none' : `${fmtInt(row.tokens)} est.`],
      ['step', `${row.step} · ${snap ? snap.name : ''}`],
    ],
  };
}

// The lamp's sentence for screen readers.
export function lampText(state) {
  if (state.lamp === 'loop') return 'Loop lamp: LOOP is lit, the loop goes on.';
  if (state.runEnd) return `Loop lamp: STOP is lit, the run ended with stop reason ${state.runEnd.reason}.`;
  return 'Loop lamp: STOP is lit, the last reply had no tool call.';
}
