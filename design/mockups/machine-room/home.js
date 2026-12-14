// Home: the room idle as the opening view, then the course map as an isometric
// cut-away of six floor slabs (parts), modules as rooms, lessons as floor tiles,
// with the plain lesson list beside it as the navigation.

import { el, pts, iso, boxFaces, drawBox, yFace, U } from './iso.js';
import { buildRoom } from './room.js';
import { GEO, frameFor } from './room.layout.js';

const params = new URLSearchParams(location.search);
const theme = params.get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;

const NS = 'http://www.w3.org/2000/svg';

function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const k in attrs) if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]);
  for (const c of kids) if (c !== null && c !== undefined) n.append(c);
  return n;
}

function idleRoom(host) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'room');
  svg.setAttribute('aria-hidden', 'true');
  host.append(svg);
  const { cam, L } = buildRoom(svg);
  const B = GEO.booth;
  el('polygon', { class: 'panel off', points: pts(yFace(B.x + 0.5, B.x + B.w - 0.5, B.y + B.d, 3.6, 4.6)) }, L.booth);
  const fit = () => {
    const vw = host.clientWidth, vh = host.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    const all = [GEO.floor, ...GEO.walls, { ...GEO.booth, h: B.h + 1 }];
    const c = frameFor(['all'], { all }, vw, vh, { pad: 18, minWidth: 300, maxScale: 1.5 });
    // Push the room to the right on wide screens so the title owns the front-left floor.
    const shift = vw > 900 ? vw * 0.12 : 0;
    cam.style.transform = `translate(${(c.tx + shift).toFixed(1)}px, ${c.ty.toFixed(1)}px) scale(${c.s.toFixed(4)})`;
    svg.style.setProperty('--inv', (1 / c.s).toFixed(4));
  };
  fit();
  new ResizeObserver(fit).observe(host);
}

// One slab per part. Rooms (modules) run along x; lessons fill each room in rows of three.
function mapLayout(index) {
  const ROWS = 3, GAP = 0.5, PAD = 0.6, TILE = 1;
  let z = 0;
  const slabs = [];
  index.parts.forEach((p, i) => {
    let x = PAD;
    const rooms = p.modules.map(m => {
      const cols = Math.ceil(m.lessons.length / ROWS);
      const r = { m, x, w: cols * TILE + 0.3, tiles: m.lessons.map((l, j) => ({ l, x: x + 0.15 + Math.floor(j / ROWS) * TILE, y: PAD + 0.15 + (j % ROWS) * TILE })) };
      x += r.w + GAP;
      return r;
    });
    const w = x - GAP + PAD;
    const d = ROWS * TILE + 0.3 + 2 * PAD;
    if (i > 0) z += (w + d) * 0.5 + 2.6;
    slabs.push({ p, z, w, d, rooms });
  });
  return slabs;
}

function drawMap(host, index) {
  const slabs = mapLayout(index);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'room map');
  svg.setAttribute('aria-hidden', 'true');
  host.append(svg);
  const g = el('g', {}, svg);
  const top = slabs[slabs.length - 1];
  // The building's spine, behind everything.
  drawBox(g, { x: -0.5, y: -0.5, z: 0, w: 0.5, d: 0.5, h: top.z + 1.5 }, { cls: 'spine', shadow: false });
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of slabs) {
    const sg = el('g', { class: 'slab', 'data-part': s.p.n }, g);
    drawBox(sg, { x: 0, y: 0, z: s.z - 0.35, w: s.w, d: s.d, h: 0.35 }, { cls: 'floor', shadow: false });
    for (const r of s.rooms) {
      const rd = 3 * 1 + 0.3;
      drawBox(sg, { x: r.x, y: 0.45, z: s.z, w: r.w, d: 0.15, h: 0.7 }, { cls: 'wall', shadow: false });
      drawBox(sg, { x: r.x - 0.15, y: 0.45, z: s.z, w: 0.15, d: rd + 0.15, h: 0.7 }, { cls: 'wall', shadow: false });
      for (const t of r.tiles) {
        const written = t.l.available;
        const b = { x: t.x + 0.1, y: t.y + 0.1, z: s.z, w: 0.8, d: 0.8, h: written ? 0.5 : 0.04 };
        if (written) {
          const a = el('a', { href: 'lesson.html', tabindex: '-1', class: 'tile-link' }, sg);
          el('title', {}, a).textContent = t.l.id + ' ' + t.l.title;
          drawBox(a, b, { cls: 'written', shadow: true });
          el('polygon', { class: 'panel lit k-user', points: pts([iso(b.x + 0.15, b.y + 0.15, b.z + b.h), iso(b.x + 0.65, b.y + 0.15, b.z + b.h), iso(b.x + 0.65, b.y + 0.65, b.z + b.h), iso(b.x + 0.15, b.y + 0.65, b.z + b.h)]) }, a);
          const p = iso(b.x + 0.8, b.y + 0.4, b.z + b.h);
          const lab = el('text', { x: (p[0] + 14).toFixed(1), y: (p[1] - 12).toFixed(1), class: 'map-call' }, sg);
          lab.append(document.createTextNode(t.l.id));
          el('tspan', { class: 'wide-only' }, lab).textContent = ' ' + t.l.title;
          el('polyline', { class: 'leader', points: pts([[p[0] + 2, p[1] - 2], [p[0] + 11, p[1] - 12]]) }, sg);
        } else {
          el('polygon', { class: 'tile-todo', points: pts(boxFaces(b).top) }, sg);
        }
      }
      const lp = iso(r.x + 0.1, s.d - 0.1, s.z);
      const mt = el('text', { x: lp[0].toFixed(1), y: (lp[1] + 18).toFixed(1), class: 'map-mod' }, sg);
      mt.textContent = r.m.id;
    }
    const pp = iso(0, 0, s.z + 1.1);
    const pt = el('text', { x: (pp[0] - 4).toFixed(1), y: (pp[1] - 4).toFixed(1), class: 'map-part', 'text-anchor': 'start' }, sg);
    pt.textContent = s.p.n + ' ' + s.p.title;
    for (const q of boxFaces({ x: 0, y: 0, z: s.z - 0.35, w: s.w, d: s.d, h: 0.35 }).outline) {
      x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
    }
  }
  y0 -= 60; x0 -= 30; x1 += 190; y1 += 30;
  const vbw = x1 - x0;
  svg.setAttribute('viewBox', `${x0.toFixed(0)} ${y0.toFixed(0)} ${vbw.toFixed(0)} ${(y1 - y0).toFixed(0)}`);
  // Keep map type at a readable size on screen whatever the map's scale.
  const fit = () => svg.style.setProperty('--inv', Math.min(2.4, vbw / Math.max(1, svg.clientWidth)).toFixed(3));
  fit();
  new ResizeObserver(fit).observe(svg);
  // Reverse paint order so higher floors (later in the list) sit above lower ones.
  return slabs;
}

function renderList(nav, index) {
  for (const p of index.parts) {
    const sec = h('section', { class: 'part' });
    sec.append(h('h3', {}, h('span', { class: 'pn' }, String(p.n)), ' ' + p.title));
    for (const m of p.modules) {
      const mod = h('div', { class: 'mod' });
      mod.append(h('h4', {}, h('span', { class: 'mid' }, m.id), ' ' + m.title));
      const ol = h('ol', {});
      for (const l of m.lessons) {
        const id = h('span', { class: 'lid' }, l.id);
        if (l.available) {
          ol.append(h('li', { class: 'written' }, h('a', { href: 'lesson.html' }, id, ' ', l.title), h('span', { class: 'state' }, ' ' + l.minutes + ' min')));
        } else {
          ol.append(h('li', {}, id, ' ' + l.title, h('span', { class: 'state' }, ' not written yet')));
        }
      }
      mod.append(ol);
      sec.append(mod);
    }
    nav.append(sec);
  }
}

async function main() {
  const index = await fetch('data/index.json').then(r => r.json());
  const c = index.counts;
  document.getElementById('counts').textContent =
    `${c.lessons} lessons in ${index.parts.length} parts: ${c.core} core, ${c.depth} in depth, ${c.specialist} specialist.`;
  const written = [];
  for (const p of index.parts) for (const m of p.modules) for (const l of m.lessons) if (l.available) written.push(l);
  document.getElementById('written-count').textContent = `${written.length} of ${c.lessons} written so far.`;
  idleRoom(document.getElementById('hero-room'));
  drawMap(document.getElementById('map'), index);
  renderList(document.getElementById('lessons'), index);
}

main();
