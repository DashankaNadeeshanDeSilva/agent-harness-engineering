// Strip Board layout: pure functions from a Run and a StepSnap to what the board shows.
// No DOM. Every strip is a snap.window.blocks entry; every bundle, tick, printer line and
// delivered copy comes from snap.sequence.messages or snap.ledger; the closing strip comes
// from the run's own run.end event. Nothing here invents an event or a number.

import { eventActors } from './course-core/run.js';
import { fmtInt } from './course-core/format.js';

export const CODE = Object.freeze({
  user: 'USR', model: 'MDL', 'tool-call': 'CALL', 'tool-result': 'RSLT', system: 'SYS', error: 'ERR',
});

export const KIND_NAME = Object.freeze({
  user: 'user', model: 'model', 'tool-call': 'tool call', 'tool-result': 'tool result',
  system: 'system', error: 'error',
});

export function seqOf(eventId) {
  return Number(String(eventId).slice(1)) || 0;
}

// Built once per run: event lookup, the step each block first appears in, the slot's scale.
export function indexRun(run) {
  const events = new Map();
  const firstStep = new Map();
  const callBlock = new Map();
  let firstRequest = null;
  let runEnd = null;
  let max = 1;
  run.steps.forEach((s, i) => {
    for (const e of s.events) {
      events.set('e' + e.seq, { event: e, step: i + 1 });
      if (e.type === 'model.request' && !firstRequest) firstRequest = e;
      if (e.type === 'model.response' && Array.isArray(e.tool_calls)) {
        for (const c of e.tool_calls) callBlock.set(c.id, 'e' + e.seq);
      }
      if (e.type === 'run.end' && !runEnd) runEnd = { event: e, step: i + 1 };
    }
    for (const b of s.window.blocks) if (!firstStep.has(b.id)) firstStep.set(b.id, i + 1);
    max = Math.max(max, s.window.total);
  });
  return { run, events, firstStep, callBlock, firstRequest, runEnd, max };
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
  if (!hit) return block.summary || block.label;
  const e = hit.event;
  if (e.type === 'user.message') return e.text;
  if (e.type === 'tool.result') return e.output;
  if (e.type === 'model.response') {
    const calls = (e.tool_calls || []).map(c => `${c.name} ${JSON.stringify(c.args)}`);
    return [e.text, ...calls].filter(Boolean).join('\n');
  }
  return e.text || block.label;
}

// The leading blocks whose running total is the request's size: what that bundle held.
export function bundleOf(blocks, tokens) {
  let sum = 0;
  const out = [];
  for (const b of blocks) {
    if (sum >= tokens) break;
    out.push(b);
    sum += b.tokens;
  }
  return out;
}

// Everything the board shows for one step.
export function boardState(ix, snap) {
  const step = snap.index + 1;
  const msgs = snap.sequence.messages;
  const blocks = snap.window.blocks.map(b => ({
    id: b.id, kind: b.kind, label: b.label, tokens: b.tokens, cached: b.cached,
    code: CODE[b.kind] || 'SYS', step: ix.firstStep.get(b.id) || step,
  }));
  const requests = snap.ledger
    .filter(r => r.from === 'harness' && r.to === 'model')
    .map(r => ({ eventId: r.eventId, tokens: r.tokens, step: r.step }));
  const responses = msgs.filter(m => m.from === 'model' && m.to === 'harness');
  const lastReq = requests[requests.length - 1] || null;
  const lastResp = responses[responses.length - 1] || null;
  const reading = lastReq && (!lastResp || seqOf(lastResp.eventId) < seqOf(lastReq.eventId)) ? lastReq : null;
  const tools = msgs.filter(m => m.from === 'harness' && m.to === 'tool');
  const lastTool = tools[tools.length - 1] || null;
  let printer = null;
  if (lastTool) {
    const hit = ix.events.get(lastTool.eventId);
    const args = hit && hit.event.args ? Object.values(hit.event.args).join(' ') : '';
    printer = { eventId: lastTool.eventId, name: lastTool.label, args };
  }
  const deliver = msgs.filter(m => m.from === 'harness' && m.to === 'user').pop() || null;
  let delivered = null;
  if (deliver) {
    const hit = ix.events.get(deliver.eventId);
    delivered = { eventId: deliver.eventId, text: hit ? hit.event.text : deliver.label };
  }
  const end = ix.runEnd && ix.runEnd.step <= step ? ix.runEnd.event : null;
  return {
    step,
    blocks,
    total: snap.window.total,
    requests,
    reading: reading ? { ...reading, slices: bundleOf(blocks, reading.tokens) } : null,
    ticks: requests.slice(0, -1).map(r => r.tokens),
    lastRead: !reading && lastReq ? lastReq.tokens : null,
    lamp: lastResp && lastResp.kind !== 'tool-call' ? 'stop' : 'loop',
    printer,
    delivered,
    runEnd: end ? { eventId: 'e' + end.seq, reason: end.reason, turns: end.turns } : null,
  };
}

// Slot scale: px per token so the run's largest window fills `height`.
export function slotScale(ix, height) {
  return height / (ix.max * 1.08);
}

// Which stations the step's events touch (eventActors). The window is the harness's own list,
// so it is lit whenever the harness acts, and when nothing has actors at all.
const STATION = { user: 'you', harness: 'window', model: 'model', tool: 'tool' };

export function activeStations(snap) {
  const on = new Set();
  for (const e of snap.events) {
    const a = eventActors(e);
    if (a) { on.add(STATION[a.from]); on.add(STATION[a.to]); }
  }
  if (!on.size) on.add('window');
  return on;
}

// The fields and text of one ledger row's message: what the turned-over view shows.
export function eventDetail(ix, row) {
  const hit = ix.events.get(row.eventId);
  const e = hit ? hit.event : null;
  let text = '';
  if (e && e.type === 'model.request') {
    const n = e.tools.length;
    text = `${e.messages.length} messages and ${n} tool definition${n === 1 ? '' : 's'}, sent whole.`;
  } else if (e && e.type === 'tool.call') text = `${e.name} ${JSON.stringify(e.args)}`;
  else if (e && e.type === 'assistant.deliver') text = e.text;
  else if (e) text = blockText(ix, { id: row.eventId, label: row.label });
  const stepName = ix.run.steps[row.step - 1] ? ix.run.steps[row.step - 1].name : '';
  return {
    text,
    fields: [
      ['event', `${row.eventId} · ${e ? e.type : ''}`],
      ['kind', row.kind === 'transport' ? 'window copy' : `${CODE[row.kind]} · ${KIND_NAME[row.kind]}`],
      ['tokens', row.tokens === null ? 'none' : `${fmtInt(row.tokens)} est.`],
      ['step', `${row.step} · ${stepName}`],
    ],
  };
}
