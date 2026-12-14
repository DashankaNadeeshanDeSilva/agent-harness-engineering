// Learner progress and preferences, kept under one localStorage key. Every storage access
// is inside try/catch; when storage is missing, throws or holds bad data, the store keeps
// working in memory. Stored shape:
// {v: 1, passed: {id: iso}, checks: {id: {itemId: true}}, last: {slug, step} | null, prefs: {}}

export const STORE_KEY = 'ahc-v1';

const VERSION = 1;

function fresh() {
  return { v: VERSION, passed: {}, checks: {}, last: null, prefs: {} };
}

function isRecord(x) {
  return x !== null && typeof x === 'object' && !Array.isArray(x);
}

// A key that can be set on a plain object without touching its prototype.
function okKey(k) {
  return typeof k === 'string' && k !== '__proto__';
}

function has(obj, k) {
  return Object.hasOwn(obj, k);
}

function stepOrNull(step) {
  return Number.isSafeInteger(step) && step >= 1 ? step : null;
}

// Keep the well-typed parts of a v1 record; anything else starts fresh.
function sanitize(raw) {
  const out = fresh();
  if (!isRecord(raw) || raw.v !== VERSION) return out;
  if (isRecord(raw.passed)) {
    for (const [id, iso] of Object.entries(raw.passed)) {
      if (okKey(id) && typeof iso === 'string') out.passed[id] = iso;
    }
  }
  if (isRecord(raw.checks)) {
    for (const [id, items] of Object.entries(raw.checks)) {
      if (!okKey(id) || !isRecord(items)) continue;
      const done = {};
      for (const [item, value] of Object.entries(items)) {
        if (okKey(item) && value === true) done[item] = true;
      }
      out.checks[id] = done;
    }
  }
  if (isRecord(raw.last) && typeof raw.last.slug === 'string') {
    out.last = { slug: raw.last.slug, step: stepOrNull(raw.last.step) };
  }
  if (isRecord(raw.prefs)) {
    for (const [k, value] of Object.entries(raw.prefs)) {
      if (okKey(k)) out.prefs[k] = value;
    }
  }
  return out;
}

function load(storage) {
  try {
    const text = storage.getItem(STORE_KEY);
    if (typeof text !== 'string') return fresh();
    return sanitize(JSON.parse(text));
  } catch (e) {
    return fresh();
  }
}

function copy(x) {
  return JSON.parse(JSON.stringify(x));
}

// The value as it will be stored and read back, or undefined when it cannot be stored
// (undefined, a function, a symbol, a BigInt, a cycle).
function roundTrip(value) {
  try {
    const text = JSON.stringify(value);
    return typeof text === 'string' ? JSON.parse(text) : undefined;
  } catch (e) {
    return undefined;
  }
}

export function createStore(storage) {
  const data = load(storage);

  function save() {
    try {
      storage.setItem(STORE_KEY, JSON.stringify(data));
    } catch (e) {
      // Storage is missing or refused the write: progress stays in memory.
    }
  }

  return {
    state() {
      return copy(data);
    },
    markCheck(lessonId, itemId) {
      if (!okKey(lessonId) || !okKey(itemId)) return;
      if (!has(data.checks, lessonId)) data.checks[lessonId] = {};
      data.checks[lessonId][itemId] = true;
      save();
    },
    checksDone(lessonId) {
      return okKey(lessonId) && has(data.checks, lessonId) ? Object.keys(data.checks[lessonId]) : [];
    },
    markPassed(lessonId, iso) {
      if (!okKey(lessonId) || typeof iso !== 'string') return;
      data.passed[lessonId] = iso;
      save();
    },
    isPassed(lessonId) {
      return okKey(lessonId) && has(data.passed, lessonId);
    },
    setLast(slug, step) {
      if (typeof slug !== 'string') return;
      data.last = { slug, step: stepOrNull(step) };
      save();
    },
    last() {
      return data.last ? { ...data.last } : null;
    },
    setPref(key, value) {
      const stored = roundTrip(value);
      if (!okKey(key) || stored === undefined) return;
      data.prefs[key] = stored;
      save();
    },
    pref(key, fallback) {
      return okKey(key) && has(data.prefs, key) ? copy(data.prefs[key]) : fallback;
    },
  };
}
