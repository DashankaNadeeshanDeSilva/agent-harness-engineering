// The course runtime's entry point. For now: load the course index and show its title and lesson count.
import { h, clear } from './core/dom.js';
import { fmtInt } from './core/format.js';

const app = document.getElementById('app');

function show(...children) {
  clear(app).append(...children);
}

fetch('data/index.json')
  .then((response) => {
    if (!response.ok) throw new Error(`data/index.json: HTTP ${response.status}`);
    return response.json();
  })
  .then((index) => {
    show(h('h1', null, index.title), h('p', null, `${fmtInt(index.counts.lessons)} lessons`));
  })
  .catch(() => {
    show(h('p', { role: 'alert' }, 'The course data did not load.'));
  });
