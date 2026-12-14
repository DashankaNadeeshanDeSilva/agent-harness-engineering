// The Run compiler: turns a compiled stage (steps of trace events) into one frozen
// snapshot per step. Each snapshot holds the complete state up to and including its
// step: sequence arrows, the context window, the ledger and the metrics. Renderers draw
// only from these snapshots.

import { fmtInt, fmtMetric } from './format.js';

export const BUILTIN_METRICS = Object.freeze({
  model_calls: Object.freeze({ label: 'Model calls', format: 'int' }),
  tool_calls: Object.freeze({ label: 'Tool calls', format: 'int' }),
  window_tokens: Object.freeze({ label: 'Tokens in window', format: 'int' }),
  window_fill: Object.freeze({ label: 'Window used', format: 'pct' }),
});

const ACTORS = {
  'user.message': ['user', 'harness'],
  'model.request': ['harness', 'model'],
  'model.response': ['model', 'harness'],
  'tool.call': ['harness', 'tool'],
  'tool.result': ['tool', 'harness'],
  'assistant.deliver': ['harness', 'user'],
};

function hasToolCalls(event) {
  return Array.isArray(event.tool_calls) && event.tool_calls.length > 0;
}

export function eventKind(event) {
  switch (event.type) {
    case 'user.message': return 'user';
    case 'model.request': return 'transport';
    case 'model.response':
      if (hasToolCalls(event)) return 'tool-call';
      if (event.stop === 'refusal' || event.stop === 'max_tokens') return 'error';
      return 'model';
    case 'tool.call': return 'tool-call';
    case 'tool.result': return event.ok === false ? 'error' : 'tool-result';
    case 'assistant.deliver': return 'model';
    case 'context.append': return event.kind;
    default: return 'system';
  }
}

export function eventActors(event) {
  const pair = ACTORS[event.type];
  return pair ? { from: pair[0], to: pair[1] } : null;
}

// "1 token", "1,200 tokens": the number as shown, singular only for one.
function tokensText(n) {
  const shown = fmtInt(n);
  return shown + (shown === '1' ? ' token' : ' tokens');
}

function toolNames(event) {
  return event.tool_calls.map(c => c.name).join(', ');
}

export function defaultLabel(event) {
  switch (event.type) {
    case 'user.message': return 'message';
    case 'model.request': return 'window · ' + tokensText(event.tokens_in);
    case 'model.response': return hasToolCalls(event) ? 'tool call: ' + toolNames(event) : 'reply';
    case 'tool.call': return event.name;
    case 'tool.result': return event.ok === false ? 'error' : 'result · ' + tokensText(event.tokens);
    case 'assistant.deliver': return 'answer';
    case 'context.append': return event.label;
    case 'context.compact': return 'summary · ' + tokensText(event.summary_tokens);
    case 'permission.decision': return event.decision + ': ' + event.tool;
    case 'run.end': return 'end: ' + event.reason;
    default: return event.type;
  }
}

function eventTokens(event) {
  if (typeof event.tokens === 'number') return event.tokens;
  if (typeof event.tokens_in === 'number') return event.tokens_in;
  if (typeof event.tokens_out === 'number') return event.tokens_out;
  return null;
}

function block(id, kind, label, tokens, summary = false) {
  return { id, kind, label, tokens, cached: false, summary };
}

// Returns the new window block list after one event. Never changes `blocks` or its items.
function windowAfter(blocks, event) {
  const id = 'e' + event.seq;
  switch (event.type) {
    case 'run.start': {
      const added = [];
      if (event.system_tokens > 0) added.push(block('system', 'system', 'System prompt', event.system_tokens));
      if (event.tools_tokens > 0) added.push(block('tools', 'system', 'Tool definitions', event.tools_tokens));
      return blocks.concat(added);
    }
    case 'user.message':
      return blocks.concat([block(id, 'user', 'Your message', event.tokens)]);
    case 'model.request': {
      let running = 0;
      let leading = true;
      return blocks.map(b => {
        running += b.tokens;
        leading = leading && running <= event.cached_tokens;
        return { ...b, cached: leading };
      });
    }
    case 'model.response': {
      const label = hasToolCalls(event) ? 'Tool call: ' + toolNames(event) : 'Model reply';
      return blocks.concat([block(id, eventKind(event), label, event.tokens_out)]);
    }
    case 'tool.result':
      return blocks.concat([block(id, eventKind(event), event.ok === false ? 'Tool error' : 'Tool result', event.tokens)]);
    case 'context.append':
      return blocks.concat([block(id, event.kind, event.label, event.tokens)]);
    case 'context.compact': {
      const replaced = new Set(event.replaced);
      const first = blocks.findIndex(b => replaced.has(b.id));
      if (first === -1) throw new Error('context.compact ' + id + ' replaces no block in the window');
      const kept = blocks.filter(b => !replaced.has(b.id));
      const summary = block(id, 'system', 'Summary', event.summary_tokens, true);
      return kept.slice(0, first).concat([summary], kept.slice(first));
    }
    default:
      return blocks;
  }
}

function metricsDefOf(stage) {
  return (stage.metrics || []).map(m => {
    if (typeof m === 'string') {
      const def = BUILTIN_METRICS[m];
      if (!def) throw new Error('unknown metric: ' + m);
      return { id: m, label: def.label, format: def.format };
    }
    return { id: m.id, label: m.label, format: m.format };
  });
}

function metricValue(def, state, values, previous) {
  switch (def.id) {
    case 'model_calls': return state.modelCalls;
    case 'tool_calls': return state.toolCalls;
    case 'window_tokens': return state.total;
    case 'window_fill': return state.capacity ? state.total / state.capacity : null;
    default:
      if (values && Object.prototype.hasOwnProperty.call(values, def.id)) return values[def.id];
      return previous === undefined ? null : previous;
  }
}

function changedLines(prevBlocks, blocks, metricsDef, prevMetrics, metrics, changedMetrics) {
  const before = new Set(prevBlocks.map(b => b.id));
  const after = new Set(blocks.map(b => b.id));
  const lines = [];
  for (const b of blocks) {
    if (!before.has(b.id)) lines.push('+ ' + b.label + ' (' + tokensText(b.tokens) + ')');
  }
  for (const b of prevBlocks) {
    if (!after.has(b.id)) lines.push('− ' + b.label);
  }
  for (const def of metricsDef) {
    if (changedMetrics.includes(def.id)) {
      lines.push('~ ' + def.label + ' ' + fmtMetric(prevMetrics[def.id], def.format) + ' to ' + fmtMetric(metrics[def.id], def.format));
    }
  }
  return lines;
}

function emptyMetrics(metricsDef, capacity) {
  const empty = { modelCalls: 0, toolCalls: 0, total: 0, capacity };
  const out = {};
  for (const def of metricsDef) out[def.id] = metricValue(def, empty, null, undefined);
  // Before the first step the window is empty, so it is 0% full whatever the capacity.
  if ('window_fill' in out) out.window_fill = 0;
  return out;
}

// A deep copy made only of plain objects and arrays, frozen at every level.
function frozenCopy(value) {
  if (Array.isArray(value)) return Object.freeze(value.map(frozenCopy));
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value)) out[key] = frozenCopy(value[key]);
    return Object.freeze(out);
  }
  return value;
}

function stepsOf(stage, variantId) {
  if (variantId === null || variantId === undefined) return stage.steps;
  const variant = (stage.variants || []).find(v => v.id === variantId);
  if (!variant) throw new Error('unknown variant: ' + variantId);
  return variant.steps;
}

function findCapacity(steps) {
  for (const step of steps) {
    for (const event of step.events) {
      if (event.type === 'run.start') return event.capacity;
    }
  }
  return null;
}

// One step of the fold: from the previous state and a step, the next state and its snapshot.
function advance(prev, step, number, metricsDef) {
  let blocks = prev.blocks;
  let capacity = prev.capacity;
  let modelCalls = prev.modelCalls;
  let toolCalls = prev.toolCalls;
  const messages = prev.messages.slice();
  const ledger = prev.ledger.slice();
  const labels = step.labels || {};

  for (const event of step.events) {
    blocks = windowAfter(blocks, event);
    if (event.type === 'run.start') capacity = event.capacity;
    if (event.type === 'model.request') modelCalls += 1;
    if (event.type === 'tool.call') toolCalls += 1;

    const eventId = 'e' + event.seq;
    const kind = eventKind(event);
    const key = String(event.seq);
    const label = Object.prototype.hasOwnProperty.call(labels, key) ? labels[key] : defaultLabel(event);
    const actors = eventActors(event);
    const from = actors ? actors.from : null;
    const to = actors ? actors.to : null;
    if (actors) messages.push({ eventId, step: number, from, to, kind, label });
    if (event.type !== 'run.start' && event.type !== 'run.end') {
      ledger.push({ n: ledger.length + 1, step: number, eventId, from, to, kind, label, tokens: eventTokens(event) });
    }
  }

  const total = blocks.reduce((t, b) => t + b.tokens, 0);
  const counts = { modelCalls, toolCalls, total, capacity };
  const metrics = {};
  for (const def of metricsDef) metrics[def.id] = metricValue(def, counts, step.values, prev.metrics[def.id]);
  // Changed means the learner sees a different number, so compare the shown values.
  const changedMetrics = metricsDef
    .filter(d => fmtMetric(metrics[d.id], d.format) !== fmtMetric(prev.metrics[d.id], d.format))
    .map(d => d.id);
  const changed = Array.isArray(step.changed)
    ? step.changed.slice()
    : changedLines(prev.blocks, blocks, metricsDef, prev.metrics, metrics, changedMetrics);

  const state = { blocks, capacity, modelCalls, toolCalls, messages, ledger, metrics };
  const snap = frozenCopy({
    index: number - 1, id: step.id, name: step.name, role: step.role, caption: step.caption,
    events: step.events, code: step.code || {},
    metrics, changedMetrics, changed,
    sequence: { messages },
    window: { capacity, total, blocks },
    ledger,
  });
  return { state, snap };
}

export function compileRun(stage, variantId = null) {
  const steps = stepsOf(stage, variantId);
  const metricsDef = metricsDefOf(stage);
  const capacity = findCapacity(steps);
  let state = {
    blocks: [], capacity: null, modelCalls: 0, toolCalls: 0, messages: [], ledger: [],
    metrics: emptyMetrics(metricsDef, null),
  };
  const snaps = [];
  steps.forEach((step, i) => {
    const next = advance(state, step, i + 1, metricsDef);
    snaps.push(next.snap);
    state = next.state;
  });
  return Object.freeze({
    renderers: frozenCopy(stage.renderers), origin: stage.origin, metricsDef: frozenCopy(metricsDef),
    capacity, steps: Object.freeze(snaps),
  });
}
