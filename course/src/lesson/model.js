// What the lesson page shows around the stage, computed from the bundle, the course index
// and the store. Pure: no DOM, no storage of its own.

function places(index) {
  const out = [];
  for (const part of (index && index.parts) || []) {
    for (const mod of part.modules || []) {
      (mod.lessons || []).forEach((lesson, i) => out.push({ part, mod, lesson, n: i + 1 }));
    }
  }
  return out;
}

// Each prerequisite with its title, whether it is written, and whether it is passed.
export function prereqStatus(bundle, index, store) {
  const all = places(index);
  return ((bundle && bundle.prerequisites) || []).map((id) => {
    const found = all.find((p) => p.lesson.id === id);
    const l = found ? found.lesson : null;
    const available = Boolean(l && l.available && l.slug);
    return {
      id,
      title: l ? l.title : null,
      available,
      passed: Boolean(store && store.isPassed(id)),
      slug: available ? l.slug : null,
    };
  });
}

// The written lessons before and after this one in course order, and the next written
// Core lesson. Each is the index entry, or null.
export function pager(bundle, index) {
  const all = places(index).map((p) => p.lesson);
  const at = all.findIndex((l) => l.id === (bundle && bundle.id));
  const written = (l) => Boolean(l.available && l.slug);
  if (at < 0) return { prev: null, next: null, nextCore: null };
  const before = all.slice(0, at).filter(written);
  const after = all.slice(at + 1).filter(written);
  return {
    prev: before.length ? before[before.length - 1] : null,
    next: after[0] || null,
    nextCore: after.find((l) => l.tier === 'core') || null,
  };
}

// The 1-based lines of one code block that a step exercises.
export function hotLines(snap, blockId) {
  const out = new Set();
  const ranges = snap && snap.code && Array.isArray(snap.code[blockId]) ? snap.code[blockId] : [];
  for (const r of ranges) {
    if (!Array.isArray(r) || !Number.isInteger(r[0]) || !Number.isInteger(r[1])) continue;
    for (let n = Math.max(1, r[0]); n <= r[1]; n++) out.add(n);
  }
  return out;
}

// Where the lesson sits: its part, its module, and "lesson n of m" within the module.
export function lessonPlace(bundle, index) {
  const found = places(index).find((p) => p.lesson.id === (bundle && bundle.id));
  if (!found) return null;
  return {
    part: { n: found.part.n, title: found.part.title },
    module: { id: found.mod.id, title: found.mod.title },
    n: found.n,
    of: found.mod.lessons.length,
  };
}

const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: '\'' };

function unescape(text) {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, name) => {
    if (name[0] === '#') {
      const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return Object.hasOwn(ENTITIES, name.toLowerCase()) ? ENTITIES[name.toLowerCase()] : whole;
  });
}

const TAG = /<span class="([a-z0-9 -]*)">|<\/span>/gi;

// The build's highlighted lines (Pygments spans, one HTML string per line) read as
// [{cls, text}] per line, so the page sets them as text and never as markup. A token that
// spans lines keeps its class on the next line; any other markup is shown as text.
export function codeTokens(lines) {
  let stack = [];
  return (lines || []).map((line) => {
    const parts = [];
    const push = (raw) => {
      if (!raw) return;
      const text = unescape(raw);
      const cls = stack.length ? stack[stack.length - 1] : '';
      const last = parts[parts.length - 1];
      if (last && last.cls === cls) last.text += text;
      else parts.push({ cls, text });
    };
    let at = 0;
    TAG.lastIndex = 0;
    for (let m = TAG.exec(line); m; m = TAG.exec(line)) {
      push(line.slice(at, m.index));
      if (m[1] !== undefined) stack.push(m[1].trim());
      else stack = stack.slice(0, -1);
      at = TAG.lastIndex;
    }
    push(line.slice(at));
    return parts;
  });
}

// A set of line numbers as ranges in words, "2 to 4, 7".
export function lineRanges(set) {
  const nums = [...set].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < nums.length; i++) {
    const start = nums[i];
    while (i + 1 < nums.length && nums[i + 1] === nums[i] + 1) i++;
    out.push(start === nums[i] ? String(start) : `${start} to ${nums[i]}`);
  }
  return out.join(', ');
}

// The listing's status line: the step and the lines of this block it runs, in words.
export function hotStatus(snap, blockId) {
  if (!snap) return '';
  const lines = hotLines(snap, blockId);
  const where = lines.size ? `${lines.size > 1 ? 'lines' : 'line'} ${lineRanges(lines)}` : 'no lines in this region';
  return `Step ${snap.index + 1}, ${snap.name}: ${where}.`;
}

// A link shown as text: the host without www, then the path without its trailing slash.
export function linkText(url) {
  try {
    const u = new URL(url);
    return u.host.replace(/^www\./, '') + u.pathname.replace(/\/$/, '');
  } catch {
    return String(url);
  }
}

export const SECTIONS = [
  ['problem', 'The problem'],
  ['watch', 'Watch it run'],
  ['hood', 'Under the hood'],
  ['try', 'Try it'],
  ['production', 'In production'],
  ['frameworks', 'In the frameworks'],
  ['check', 'Check'],
  ['build', 'Build step'],
];

// The section index: the sections the bundle has, in order, then Sources when it has any.
export function sectionList(bundle) {
  const have = (bundle && bundle.sections) || {};
  const out = SECTIONS.filter(([key]) => Object.hasOwn(have, key));
  if (bundle && Array.isArray(bundle.sources) && bundle.sources.length) out.push(['sources', 'Sources']);
  return out;
}

// The pinned stage's sticky top, in px: under the section index (46), or higher when the stage
// is taller than the viewport allows, so its foot (the caption) stays 8px above the bottom.
export function stickyTop(viewportH, stageH) {
  if (!(viewportH > 0) || !Number.isFinite(stageH)) return 46;
  return Math.min(46, viewportH - stageH - 8);
}
