// Strip Board layout: pure functions from a Run and a StepSnap to what the board shows.
// No DOM. Every strip is a snap.window.blocks entry; every bundle, tick, printer line and
// delivered copy comes from snap.sequence.messages or snap.ledger; the closing strip comes
// from the run's own run.end event. Nothing here invents an event or a number.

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
