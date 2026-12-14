// Isometric primitives: a pure projection, box faces as polygons, and a tiny SVG
// element helper. One light source, top left: the top face is lightest, the +y face
// (screen lower left) is the middle tone, the +x face (screen lower right) the darkest,
// and cast shadows fall along +x as flat polygons.

export const U = 22;
const COS = Math.cos(Math.PI / 6);
const NS = 'http://www.w3.org/2000/svg';

export function iso(x, y, z = 0) {
  return [(x - y) * COS * U, ((x + y) * 0.5 - z) * U];
}

export function pts(list) {
  return list.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
}

// b = {x, y, z, w, d, h}. Faces as point lists.
export function boxFaces(b) {
  const { x, y, z = 0, w, d, h } = b;
  const t = z + h;
  return {
    top: [iso(x, y, t), iso(x + w, y, t), iso(x + w, y + d, t), iso(x, y + d, t)],
    left: [iso(x, y + d, t), iso(x + w, y + d, t), iso(x + w, y + d, z), iso(x, y + d, z)],
    right: [iso(x + w, y, t), iso(x + w, y + d, t), iso(x + w, y + d, z), iso(x + w, y, z)],
    outline: [iso(x, y, t), iso(x + w, y, t), iso(x + w, y, z), iso(x + w, y + d, z), iso(x, y + d, z), iso(x, y + d, t)],
  };
}

// The cast shadow of a box standing on the plane z = base: its footprint pushed along +x.
export function shadowOf(b, base = b.z || 0, k = 0.85) {
  const { x, y, w, d, h } = b;
  const s = h * k;
  return [iso(x, y, base), iso(x + w + s, y, base), iso(x + w + s, y + d, base), iso(x, y + d, base)];
}

// Screen bounding box of a list of boxes.
export function boundsOf(boxes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of boxes) {
    for (const p of boxFaces(b).outline) {
      x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
      y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
    }
  }
  return { x0, y0, x1, y1 };
}

export function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}

// A solid: shadow (optional), three faces and the outer silhouette.
export function drawBox(parent, b, { cls = '', shadow = true, sil = true } = {}) {
  const g = el('g', { class: 'solid ' + cls }, parent);
  if (shadow) el('polygon', { class: 'shadow', points: pts(shadowOf(b)) }, g);
  const f = boxFaces(b);
  el('polygon', { class: 'f-left', points: pts(f.left) }, g);
  el('polygon', { class: 'f-right', points: pts(f.right) }, g);
  el('polygon', { class: 'f-top', points: pts(f.top) }, g);
  if (sil) el('polygon', { class: 'sil', points: pts(f.outline) }, g);
  return g;
}

// A parallelogram on the +y face plane (y = const) from x0..x1, z0..z1.
export function yFace(x0, x1, y, z0, z1) {
  return [iso(x0, y, z1), iso(x1, y, z1), iso(x1, y, z0), iso(x0, y, z0)];
}

// A parallelogram on the +x face plane (x = const) from y0..y1, z0..z1.
export function xFace(x, y0, y1, z0, z1) {
  return [iso(x, y0, z1), iso(x, y1, z1), iso(x, y1, z0), iso(x, y0, z0)];
}

// A floor rectangle (z = const).
export function floorRect(x0, y0, x1, y1, z = 0) {
  return [iso(x0, y0, z), iso(x1, y0, z), iso(x1, y1, z), iso(x0, y1, z)];
}

// Role shape marks, drawn at (cx, cy) with radius r, so kind is never colour alone.
export function markPath(kind, cx, cy, r) {
  const f = n => n.toFixed(1);
  switch (kind) {
    case 'user': return `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1,0 ${f(2 * r)},0a${f(r)},${f(r)} 0 1,0 ${f(-2 * r)},0Z`;
    case 'model': return `M${f(cx)},${f(cy - r)}L${f(cx + r)},${f(cy)}L${f(cx)},${f(cy + r)}L${f(cx - r)},${f(cy)}Z`;
    case 'tool-call': return `M${f(cx - r)},${f(cy - r)}L${f(cx + r)},${f(cy)}L${f(cx - r)},${f(cy + r)}Z`;
    case 'tool-result': return `M${f(cx - r)},${f(cy - r)}h${f(2 * r)}v${f(2 * r)}h${f(-2 * r)}Z`;
    case 'error': return `M${f(cx - r)},${f(cy - r)}h${f(1.2 * r)}l${f(0.8 * r)},${f(0.8 * r)}v${f(1.2 * r)}h${f(-2 * r)}Z`;
    case 'transport': return `M${f(cx - r)},${f(cy - r * 0.35)}h${f(2 * r)}v${f(0.7 * r)}h${f(-2 * r)}Z`;
    default: return `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1,0 ${f(2 * r)},0a${f(r)},${f(r)} 0 1,0 ${f(-2 * r)},0Zm${f(r * 0.5)},0a${f(r * 0.5)},${f(r * 0.5)} 0 1,1 ${f(r)},0a${f(r * 0.5)},${f(r * 0.5)} 0 1,1 ${f(-r)},0Z`;
  }
}

export const KIND_WORD = {
  user: 'user', model: 'model', 'tool-call': 'tool call', 'tool-result': 'tool result',
  system: 'system', error: 'error', transport: 'request',
};
