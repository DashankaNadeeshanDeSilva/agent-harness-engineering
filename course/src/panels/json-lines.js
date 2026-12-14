// A value as pretty-printed JSON, one entry per line, so the inspector can set each line as
// text and put a note beside it. Two-space depth; an object or array opens and closes on its
// own lines (an empty one stays on one line); keys keep their order. A string longer than
// 160 characters is cut with "…" and its full length goes in the line's note.

import { fmtInt } from '../core/format.js';

const CUT = 160;

function keyPath(base, key) {
  return base ? base + '.' + key : key;
}

function scalar(value, note) {
  if (typeof value !== 'string') return { text: JSON.stringify(value), note };
  const chars = Array.from(value);
  if (chars.length <= CUT) return { text: JSON.stringify(value), note };
  const cut = `Shown cut: the full text is ${fmtInt(chars.length)} characters.`;
  return { text: JSON.stringify(chars.slice(0, CUT).join('') + '…'), note: note ? note + ' ' + cut : cut };
}

export function jsonLines(value, notes = {}) {
  const lines = [];

  function noteFor(path) {
    return Object.prototype.hasOwnProperty.call(notes, path) ? notes[path] : null;
  }

  // One member: `prefix` is '"key": ' inside an object, '' otherwise; `comma` when more follow.
  function walk(v, depth, path, prefix, comma) {
    const tail = comma ? ',' : '';
    const note = noteFor(path);
    const isArray = Array.isArray(v);
    if (v !== null && typeof v === 'object') {
      const entries = isArray ? v.map((item, i) => [i, item]) : Object.entries(v);
      const [open, close] = isArray ? ['[', ']'] : ['{', '}'];
      if (!entries.length) {
        lines.push({ depth, text: prefix + open + close + tail, path, note });
        return;
      }
      lines.push({ depth, text: prefix + open, path, note });
      entries.forEach(([k, item], i) => {
        const more = i < entries.length - 1;
        if (isArray) walk(item, depth + 1, `${path}[${k}]`, '', more);
        else walk(item, depth + 1, keyPath(path, k), JSON.stringify(k) + ': ', more);
      });
      lines.push({ depth, text: close + tail, path, note: null });
      return;
    }
    const s = scalar(v, note);
    lines.push({ depth, text: prefix + s.text + tail, path, note: s.note });
  }

  walk(value, 0, '', '', false);
  return lines;
}
