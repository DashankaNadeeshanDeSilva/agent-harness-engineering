// Checking hooks shared by both pages: ?theme=dark|light sets data-theme, ?motion=reduce
// sets data-motion. Neither is a visible switch; the pages follow the system otherwise.

export function applyQuery() {
  const q = new URLSearchParams(location.search);
  const theme = q.get('theme');
  if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;
  if (q.get('motion') === 'reduce') document.documentElement.dataset.motion = 'reduce';
}

export function reducedMotion() {
  return document.documentElement.dataset.motion === 'reduce'
    || matchMedia('(prefers-reduced-motion: reduce)').matches;
}
