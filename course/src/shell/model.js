// What the home view and the sidebar show, computed from the course index and the store.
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

export function homeModel(index, store, tier) {
  const filter = TIERS.includes(tier) ? tier : 'all';
  const progress = { corePassed: 0, coreTotal: 0, passed: 0, total: 0 };

  const parts = ((index && index.parts) || []).map((part) => {
    const modules = (part.modules || []).map((mod) => {
      const lessons = (mod.lessons || []).map((lesson) => {
        const passed = store.isPassed(lesson.id);
        const core = lesson.tier === 'core';
        progress.total += 1;
        if (passed) progress.passed += 1;
        if (core) progress.coreTotal += 1;
        if (core && passed) progress.corePassed += 1;
        return { ...lesson, passed, shown: filter === 'all' || lesson.tier === filter };
      });
      return { id: mod.id, title: mod.title, shown: lessons.some((l) => l.shown), lessons };
    });
    return { n: part.n, title: part.title, shown: modules.some((m) => m.shown), modules };
  });

  const last = store.last();
  const entry = last ? lessonBySlug(index, last.slug) : null;
  const resume = entry ? { slug: entry.slug, step: last.step, title: entry.title } : null;

  return { parts, progress, resume };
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
