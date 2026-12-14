// Routes: #home, #<slug>, #<slug>-s<n> (n is the 1-based step). Every hash that is not
// one of these, for a slug in the course's list, routes home. Nothing here throws.

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const STEP_SUFFIX = /-s\d+$/;
const RESERVED = ['settings', 'sidebar', 'customize', 'upgrade', 'downloads'];
const WITH_STEP = /^(.+)-s(\d+)$/;

function isSlug(s) {
  return typeof s === 'string'
    && SLUG.test(s)
    && !STEP_SUFFIX.test(s)
    && !RESERVED.includes(s)
    && !s.startsWith('comment-');
}

function known(s, slugs) {
  return Array.isArray(slugs) && isSlug(s) && slugs.includes(s);
}

// 0 means no step. A step too large to be a safe integer becomes the largest one, which
// the stage clamps to the last step.
function stepNumber(digits) {
  const n = Number(digits);
  if (n === 0) return null;
  return Number.isSafeInteger(n) ? n : Number.MAX_SAFE_INTEGER;
}

export function parseHash(hash, slugs) {
  const home = { view: 'home' };
  if (typeof hash !== 'string') return home;
  const h = hash.startsWith('#') ? hash.slice(1) : hash;
  if (h === 'home') return home;
  if (known(h, slugs)) return { view: 'lesson', slug: h, step: null };
  const m = WITH_STEP.exec(h);
  if (m && known(m[1], slugs)) return { view: 'lesson', slug: m[1], step: stepNumber(m[2]) };
  return home;
}

export function formatHash(route) {
  if (!route || route.view !== 'lesson' || !isSlug(route.slug)) return 'home';
  const { slug, step } = route;
  return Number.isSafeInteger(step) && step >= 1 ? slug + '-s' + step : slug;
}
