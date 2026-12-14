// Sequence diagram layout: lanes for the actors and one row per arrow, in trace order
// across the whole run. Pure: numbers and strings only, no DOM.

export const ACTORS = Object.freeze([
  Object.freeze({ id: 'user', label: 'You' }),
  Object.freeze({ id: 'harness', label: 'Harness' }),
  Object.freeze({ id: 'model', label: 'Model' }),
  Object.freeze({ id: 'tool', label: 'Tool' }),
]);

// Every arrow of the run. The last snapshot holds the complete list.
function allMessages(run) {
  const steps = run && Array.isArray(run.steps) ? run.steps : [];
  const last = steps[steps.length - 1];
  return last && last.sequence ? last.sequence.messages : [];
}

export function layoutSequence(run, { width = 560, top = 44, rowGap = 34, inset = 6 } = {}) {
  const messages = allMessages(run);
  const used = new Set();
  for (const m of messages) {
    used.add(m.from);
    used.add(m.to);
  }
  const actors = ACTORS.filter(a => used.has(a.id));
  const lanes = actors.map((a, i) => ({ id: a.id, label: a.label, x: (width * (2 * i + 1)) / (2 * actors.length) }));
  const xOf = new Map(lanes.map(l => [l.id, l.x]));

  const rows = messages.map((m, i) => {
    const from = xOf.get(m.from);
    const to = xOf.get(m.to);
    const dir = to > from ? 1 : -1;
    return {
      eventId: m.eventId, step: m.step, y: top + rowGap * (i + 1),
      x1: from + inset * dir, x2: to - inset * dir, dir, kind: m.kind, label: m.label,
    };
  });
  const height = top + rowGap * (rows.length + 1);
  return { width, height, lanes, rows };
}

export function rowStates(layout, stepNumber) {
  const states = new Map();
  for (const r of layout.rows) {
    states.set(r.eventId, r.step < stepNumber ? 'past' : r.step === stepNumber ? 'now' : 'future');
  }
  return states;
}
