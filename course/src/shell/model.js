// What the home view, its course map and the Lessons drawer show, computed from the course index and the store.
// Pure: no DOM, no storage of its own.

const TIERS = ['core', 'depth', 'specialist'];

function allLessons(index) {
  const out = [];
  for (const part of (index && index.parts) || []) {
    for (const mod of part.modules || []) out.push(...(mod.lessons || []));
  }
  return out;
}

// The index entry of the available lesson with this slug, or null.
export function lessonBySlug(index, slug) {
  if (typeof slug !== 'string' || slug === '') return null;
  return allLessons(index).find((l) => l.available && l.slug === slug) || null;
}

// Each lesson gets a map state: 'current' (the resume lesson), else 'passed', else 'written'
// (available), else 'blank'. A module is current when it holds the current lesson. `start` is
// the first available lesson in course order, offered when there is no resume. On narrow
// screens only the bay with `open` starts unfolded: the current module, or with no resume
// the module that holds the Start lesson. The tier
// filter sets only `shown`; it never changes a state.
export function homeModel(index, store, tier) {
  const filter = TIERS.includes(tier) ? tier : 'all';
  const progress = { corePassed: 0, coreTotal: 0, passed: 0, total: 0 };

  const last = store.last();
  const entry = last ? lessonBySlug(index, last.slug) : null;
  const resume = entry ? { slug: entry.slug, step: last.step, title: entry.title } : null;
  const first = allLessons(index).find((l) => l.available && l.slug) || null;
  const start = first ? { slug: first.slug, title: first.title, id: first.id } : null;

  function stateOf(lesson, passed) {
    if (entry && lesson.id === entry.id) return 'current';
    if (passed) return 'passed';
    return lesson.available ? 'written' : 'blank';
  }

  const parts = ((index && index.parts) || []).map((part) => {
    const modules = (part.modules || []).map((mod) => {
      const lessons = (mod.lessons || []).map((lesson) => {
        const passed = store.isPassed(lesson.id);
        const core = lesson.tier === 'core';
        progress.total += 1;
        if (passed) progress.passed += 1;
        if (core) progress.coreTotal += 1;
        if (core && passed) progress.corePassed += 1;
        return { ...lesson, passed, state: stateOf(lesson, passed), shown: filter === 'all' || lesson.tier === filter };
      });
      const current = lessons.some((l) => l.state === 'current');
      const holdsStart = !resume && start !== null && lessons.some((l) => l.id === start.id);
      return {
        id: mod.id, title: mod.title, shown: lessons.some((l) => l.shown),
        current, open: current || holdsStart, lessons,
      };
    });
    return { n: part.n, title: part.title, shown: modules.some((m) => m.shown), modules };
  });

  return { parts, progress, resume, start };
}

// What a route means for the lesson currently loaded. `current` is null or
// {slug, status: 'loading'|'ready'|'failed'}. 'step' is a step change inside the lesson on
// screen (the stage handles it); 'remember' keeps the latest step while the bundle loads;
// a lesson that failed to load is opened again.
export function lessonRouteAction(current, route) {
  if (!route || route.view !== 'lesson') return 'home';
  if (!current || current.slug !== route.slug) return 'open';
  if (current.status === 'ready') return 'step';
  if (current.status === 'loading') return 'remember';
  return 'open';
}

// What a folded module in the lesson list says it holds: its lessons the tier filter shows,
// and how many of those are written.
export function shownCounts(mod) {
  const shown = ((mod && mod.lessons) || []).filter((l) => l.shown);
  return { lessons: shown.length, written: shown.filter((l) => l.available).length };
}
