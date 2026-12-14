// Home page for the Exploded Drawing mock-up: the course as a sheet index on a cell grid,
// one band per part, module boundaries ruled, plus the plain lesson list for navigation.

const $ = id => document.getElementById(id);
// Sample progress so the cell states can be judged. These lessons are not written.
const SAMPLE_PASSED = new Set(['01.1', '01.2', '01.3', '02.1']);
const CURRENT = '02.2';

function esc(t) {
  return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function state(l) {
  if (l.id === CURRENT) return 'current';
  if (SAMPLE_PASSED.has(l.id)) return 'passed';
  return l.available ? 'written' : 'none';
}

const STATE_WORD = { current: 'current, written', passed: 'passed (sample)', written: 'written', none: 'not written yet' };

async function main() {
  const index = await fetch('data/index.json').then(r => r.json());
  const all = index.parts.flatMap(p => p.modules.flatMap(m => m.lessons));
  const written = all.filter(l => l.available);
  const c = index.counts;

  $('lead').textContent = `${c.lessons} lessons in ${index.parts.length} parts, from what a model call is to running agent systems in production. Each sheet pairs the lesson's prose with a stage you can step through.`;
  $('setblock').innerHTML = [
    ['Sheets', c.lessons], ['Written', written.length], ['Core', c.core], ['Depth', c.depth], ['Specialist', c.specialist],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');

  const cur = all.find(l => l.id === CURRENT);
  $('continue').innerHTML = `Continue with <a href="lesson.html">${esc(cur.id)} ${esc(cur.title)}</a>`;

  // The grid: one band per part. Each cell is a lesson; its class is its state.
  $('grid').innerHTML = index.parts.map(p => {
    const cells = p.modules.map(m => m.lessons.map((l, i) => {
      const s = state(l);
      const cls = `cell s-${s}${i === 0 ? ' m-start' : ''}`;
      const label = `${l.id} ${l.title} (${STATE_WORD[s]})`;
      const inner = `<i></i><span>${esc(l.id)}</span>`;
      return l.available
        ? `<a class="${cls}" href="lesson.html" tabindex="-1" title="${esc(label)}">${inner}</a>`
        : `<span class="${cls}" title="${esc(label)}">${inner}</span>`;
    }).join('')).join('');
    const n = p.modules.reduce((a, m) => a + m.lessons.length, 0);
    return `<div class="band"><div class="band-label"><span class="band-n">${p.n}</span><span class="band-t">${esc(p.title)}</span>` +
      `<span class="band-c">${n} lessons, modules ${p.modules[0].id} to ${p.modules[p.modules.length - 1].id}</span></div>` +
      `<div class="cells">${cells}</div></div>`;
  }).join('');

  // The accessible navigation: every lesson as a plain list.
  $('list').innerHTML = index.parts.map(p =>
    `<section class="lp"><h3>Part ${p.n}: ${esc(p.title)}</h3>` +
    p.modules.map(m => `<h4>${esc(m.id)} ${esc(m.title)}</h4><ol>` +
      m.lessons.map(l => {
        const s = state(l);
        const name = `<span class="ln">${esc(l.id)}</span> ${esc(l.title)}`;
        const tag = s === 'none' ? '' : ` <span class="lt">${STATE_WORD[s]}</span>`;
        return `<li class="s-${s}">${l.available ? `<a href="lesson.html">${name}</a>` : name}${tag}</li>`;
      }).join('') + '</ol>').join('') + '</section>').join('');
}

main().catch(err => {
  $('grid').textContent = 'The course index could not load: ' + err.message;
  console.error(err);
});
