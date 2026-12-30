// The office on a bright morning, drawn as isometric SVG. It acts out what the engine reports and decides nothing.
import { hush, play as sound, say } from '/sound.js';

const NS = 'http://www.w3.org/2000/svg';
const U = 54; // pixels per floor unit
const COS = Math.cos(Math.PI / 6);
/** Floor coordinates to screen: x runs down-right, y runs down-left, z is up. */
const at = (x, y, z = 0) => [(x - y) * COS * U, (x + y) * 0.5 * U - z * U];
/** The points in space behind every outline drawn, so the building can be turned as a solid (turn.js). */
const solids = new Map();
const pts = (...list) => {
  const flat = list.map((p) => at(...p).map((n) => n.toFixed(1)).join(',')).join(' ');
  solids.set(flat, list.map(([x, y, z = 0]) => [x, y, z]));
  return flat;
};
/** Notes where a drawing sits in space. */
const placed = (node, where) => Object.assign(node, where);

function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (k === 'style') node.style.cssText = v; else node.setAttribute(k, v); // the security policy blocks style attributes
  node.append(...children);
  return node;
}
const poly = (fill, ...list) => svg('polygon', { points: pts(...list), fill, stroke: fill });

/** A box standing on z with its three visible faces: top, left (+y) and right (+x). */
function box(x, y, z, w, d, h, [top, left, right], attrs = {}) {
  return placed(svg('g', attrs,
    poly(left, [x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]),
    poly(right, [x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]),
    poly(top, [x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]),
    svg('polyline', { class: 'edge', points: pts([x, y + d, z + h], [x + w, y + d, z + h], [x + w, y, z + h]) })), { box3: [x, y, z, w, d, h, [top, left, right]] });
}
/** A group whose own axes lie on a left-facing (+y) wall: x along the wall, y down it, in pixels. */
function onLeftFace(x, y, z, ...children) {
  const [X, Y] = at(x, y, z);
  return placed(svg('g', { transform: `matrix(${COS} .5 0 1 ${X} ${Y})` }, ...children), { face3: { left: true, at: [x, y, z] } });
}
/** The same for a wall that faces right (+x). */
function onRightFace(x, y, z, ...children) {
  const [X, Y] = at(x, y, z);
  return placed(svg('g', { transform: `matrix(${COS} -.5 0 1 ${X} ${Y})` }, ...children), { face3: { left: false, at: [x, y, z] } });
}
const words = (text, attrs) => svg('text', attrs, text);

const OAK = ['#e6cda6', '#cba878', '#ae8b5d'];
const GREEN = ['#3f755d', '#2b5a45', '#204636'];
const BRASS = '#b8923f';
const DESKS = {
  support: { x: 2.0, y: 4.75, name: 'SUPPORT', body: ['#f3a582', '#dc7d57', '#b86241'] },
  sales: { x: 3.6, y: 1.65, name: 'SALES', body: ['#f0cb69', '#d3a63c', '#ab8428'] },
  ops: { x: 6.6, y: 4.75, name: 'OPS', body: ['#86bfe2', '#5698c3', '#3f7699'] },
  finance: { x: 8.7, y: 1.65, name: 'FINANCE', body: ['#86d3ab', '#51a97f', '#3a8562'] },
};
const DOOR = [0.15, 6.6];
const CUSTOMER = [1.15, 6.35];
const CABINET = [6.7, 0.5];
const VAULT = [11.1, 0.95];
const RACK = [0.95, 0.55];
const AISLE = 3.1; // the clear walkway between the two rows of desks

const home = (id) => [DESKS[id].x, DESKS[id].y - 0.65];
/** Floor points a clerk rolls through, starting at its own desk. */
function route(from, to) {
  const [hx, hy] = home(from);
  const back = hy < AISLE - 1; // the back row has desks in front of it, so it leaves sideways
  if (to === 'vault') return [[hx, hy], [10, 1], [10, 1.95], [10.65, 1.95]];
  const gate = from === 'sales' ? 5 : from === 'finance' ? 7.35 : hx;
  if (to === 'cabinet') return back ? [[hx, hy], [gate, hy], [gate, 1.5], [6.6, 1.5]] : [[hx, hy], [hx, AISLE], [6, AISLE], [6, 1.5], [6.4, 1.5]];
  const stop = { support: [3, 3.45], ops: [5.6, 3.45], sales: [4.6, 2.7], finance: [7.65, 2.7] }[to];
  return [[hx, hy], ...(back ? [[gate, hy]] : []), [gate, AISLE], [stop[0], AISLE], stop];
}

/** Where a paper lies when a desk (or anyone else) has it. */
const spot = (who) => (DESKS[who] ? [DESKS[who].x + 0.1, DESKS[who].y + 0.3, 0.95] : who === 'cabinet' ? [...CABINET, 1.75] : who === 'vault' ? [VAULT[0] - 0.6, VAULT[1] + 1, 1] : [...CUSTOMER, 1.35]);

const DARK = ['#53685e', '#3c4e46', '#2c3b34'];
const PORCELAIN = ['#ffffff', '#edf3ef', '#ccd8d1'];
const paper = (cls) => svg('g', { class: cls }, svg('path', { d: 'M-20 -5 L3 -17 L22 -6 L-2 7 Z' }), svg('path', { class: 'ink', d: 'M-11 -4 L5 -12 M-5 -1 L11 -9' }), svg('circle', { class: 'seal', cx: 14, cy: -3, r: 6 }));
/** Dots over a head while the model is being asked. */
const dots = (y) => svg('g', { class: 'emote', transform: `translate(0 ${y})` }, svg('rect', { x: -25, y: -13, width: 50, height: 26, rx: 13 }), ...[-12, 0, 12].map((x) => svg('circle', { cx: x, cy: 0, r: 4 })));

const HATS = {
  support: () => svg('g', { fill: 'none', stroke: '#26332d', 'stroke-width': 5, 'stroke-linecap': 'round' }, svg('path', { d: 'M-25 -92 q2 -26 26 -26 q22 0 24 24' }), svg('path', { d: 'M-24 -90 q0 18 14 20', 'stroke-width': 3 }), svg('circle', { cx: -9, cy: -70, r: 3, fill: '#26332d' })),
  sales: () => svg('path', { d: 'M-12 -44 l-12 -9 v14 z M-12 -44 l12 -3 v14 z', fill: '#c2342a', stroke: '#8d2c22', 'stroke-width': 1.5 }),
  ops: () => svg('g', {}, svg('path', { d: 'M-27 -101 q3 -25 27 -25 q24 0 27 23 q-27 15 -54 2 z', fill: '#ffd45c' }), svg('path', { d: 'M-4 -126 q8 12 5 29', fill: 'none', stroke: '#d3a52d', 'stroke-width': 5 })),
  finance: () => svg('path', { d: 'M-27 -98 q-10 14 -6 18 q18 13 33 13 q4 -9 0 -18 z', fill: '#1f7a4b', opacity: 0.92 }),
};

/** A robot on wheels, drawn around its own spot on the floor. */
function clerk(id) {
  const { body } = DESKS[id];
  const arm = (side) => {
    const [a, b] = [at(side * 0.42, 0.1, 1.12), at(side * 0.24, 0.36, 1.02)];
    return svg('path', { class: `arm ${side < 0 ? 'left' : 'right'}`, d: `M${a} Q${[a[0] + side * 9, a[1] + 15]} ${b}`, stroke: body[2] });
  };
  return svg('g', { class: 'clerk', 'data-desk': id },
    svg('ellipse', { cx: 6, cy: 4, rx: 42, ry: 19, fill: 'url(#shadow)' }),
    box(-0.3, -0.16, 0, 0.6, 0.32, 0.17, DARK),
    svg('g', { class: 'body' },
      box(-0.13, -0.08, 0.17, 0.26, 0.16, 0.4, DARK),
      box(-0.42, -0.18, 0.52, 0.84, 0.36, 0.74, body, { class: 'soft' }),
      onLeftFace(-0.42, 0.18, 1.26, svg('rect', { x: 28, y: 8, width: 11, height: 8, rx: 1.5, fill: '#fff', opacity: 0.85 }), svg('path', { d: 'M8 27h29M8 32h29', stroke: body[2], 'stroke-width': 2, 'stroke-linecap': 'round' })),
      box(-0.12, -0.05, 1.26, 0.24, 0.16, 0.08, DARK),
      box(-0.38, -0.2, 1.33, 0.76, 0.44, 0.6, PORCELAIN, { class: 'soft' }),
      onLeftFace(-0.31, 0.24, 1.86, svg('rect', { width: 0.62 * U, height: 0.46 * U, rx: 5, fill: '#12211b' }),
        svg('g', { class: 'face' }, svg('rect', { x: 6, y: 5, width: 6, height: 9, rx: 3 }), svg('rect', { x: 21, y: 5, width: 6, height: 9, rx: 3 })),
        svg('rect', { class: 'mouth', x: 10, y: 17, width: 13, height: 4, rx: 2 })),
      HATS[id](), arm(-1), arm(1),
      svg('g', { transform: `translate(${at(0.05, 0.5, 1.02)})` }, paper('held'))),
    dots(-146));
}

/** A banker's lamp. */
function lamp(x, y) {
  return placed(svg('g', { class: 'lamp', transform: `translate(${at(x, y, 0.92)})` },
    svg('ellipse', { cx: 0, cy: 0, rx: 10, ry: 5, fill: BRASS }), svg('path', { d: 'M0 -1 V-34', stroke: BRASS, 'stroke-width': 3.5 }),
    svg('path', { class: 'cone', d: 'M-18 -27 L18 -17 L30 8 L-26 2 Z' }),
    svg('g', { transform: 'skewY(16)' }, svg('path', { class: 'shade', d: 'M-20 -27 q0 -15 20 -15 q20 0 20 15 z' }), svg('path', { d: 'M-13 -33 q3 -6 11 -6', fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-linecap': 'round', opacity: 0.6 }))), { at3: [x, y, 0.92] });
}

/** Leaves on stems in a pot. */
function plant(x, y, size = 1) {
  const leaves = [-62, 58, -38, 36, -16, 14, 0].map((a, i) => svg('path', { d: `M0 0 q-13 -${22 + i * 3} 0 -${46 + i * 6} q13 ${22 + i * 3} 0 ${46 + i * 6}`, fill: ['#3f8a63', '#57a57b', '#2f7452'][i % 3], transform: `rotate(${a})` }));
  return placed(svg('g', { transform: `translate(${at(x, y)}) scale(${size})` }, svg('ellipse', { cx: 6, cy: 3, rx: 34, ry: 15, fill: 'url(#shadow)' }),
    svg('path', { d: 'M-17 -32 h34 l-5 32 q-12 7 -24 0 z', fill: '#e7eeea' }), svg('path', { d: 'M4 -32 h13 l-5 32 q-4 3 -9 3.5 z', fill: '#c3d0c8' }), svg('ellipse', { cx: 0, cy: -32, rx: 17, ry: 7, fill: '#6b5239' }),
    svg('g', { class: 'leaves', transform: 'translate(0 -32)' }, ...leaves)), { at3: [x, y, 0], size });
}

/** A sofa and a low table, for customers with patience. */
function lounge() {
  const cloth = ['#a9c9b9', '#86ad9a', '#6d9583'];
  return svg('g', {}, box(9.5, 4.45, 0.1, 2.2, 0.24, 0.75, cloth, { class: 'soft' }), box(9.5, 4.65, 0.1, 2.2, 0.7, 0.32, cloth, { class: 'soft' }),
    box(9.42, 4.5, 0.1, 0.22, 0.85, 0.5, cloth, { class: 'soft' }), box(11.56, 4.5, 0.1, 0.22, 0.85, 0.5, cloth, { class: 'soft' }),
    box(10.0, 5.85, 0.3, 1.2, 0.62, 0.07, OAK), box(10.08, 5.95, 0, 0.08, 0.42, 0.3, DARK), box(11.04, 5.95, 0, 0.08, 0.42, 0.3, DARK),
    box(10.3, 6.0, 0.37, 0.4, 0.28, 0.05, ['#f3a582', '#dc7d57', '#b86241']), box(10.33, 6.02, 0.42, 0.36, 0.26, 0.04, PORCELAIN));
}

const PROPS = {
  support: ({ x, y }) => svg('g', {}, box(x + 0.5, y + 0.05, 0.92, 0.34, 0.3, 0.1, ['#e05545', '#b53c2f', '#8d2c22']), box(x + 0.44, y + 0.12, 1.02, 0.46, 0.13, 0.08, ['#f0705f', '#c04a3b', '#97382c'])),
  sales: ({ x, y }) => svg('g', {}, box(x + 0.55, y + 0.05, 0.92, 0.24, 0.24, 0.24, ['#f6f3e4', '#d9d5c0', '#c2bda5']), placed(svg('g', { transform: `translate(${at(x + 0.67, y + 0.17, 1.16)})` }, svg('path', { d: 'M0 0 c-14 -14 -18 -28 -6 -36 c2 12 8 18 6 36 c0 -18 10 -26 18 -26 c2 14 -6 22 -18 26', fill: '#57a57b' })), { at3: [x + 0.67, y + 0.17, 1.16] })),
  ops: ({ x, y }) => svg('g', {}, box(x + 0.42, y - 0.02, 0.92, 0.46, 0.4, 0.34, ['#d9a866', '#b98746', '#966b34']), box(x + 0.5, y + 0.04, 1.26, 0.3, 0.28, 0.22, ['#e2b67a', '#c39251', '#a0743b'])),
  finance: ({ x, y }) => svg('g', {}, ...[0, 1, 2].map((i) => box(x + 0.5, y + 0.05, 0.92 + i * 0.07, 0.32, 0.22, 0.05, ['#9fe0b4', '#5fae7f', '#458a62']))),
};

function desk(id) {
  const d = DESKS[id];
  const [fx, fy] = at(d.x, d.y + 0.2);
  return svg('g', { class: 'desk', 'data-desk': id },
    svg('ellipse', { class: 'pool', cx: fx, cy: fy, rx: 2.3 * U, ry: 1.3 * U }),
    box(d.x - 0.9, d.y - 0.28, 0, 1.8, 0.85, 0.84, GREEN), box(d.x - 0.98, d.y - 0.35, 0.84, 1.96, 1, 0.08, OAK),
    onLeftFace(d.x - 0.9, d.y + 0.57, 0.8, svg('rect', { x: 6, y: 7, width: 1.8 * U - 12, height: 29, rx: 2, class: 'plate' }), words(d.name, { x: 0.9 * U, y: 29, class: 'plate-text' })),
    PROPS[id](d), lamp(d.x - 0.7, d.y + 0.05));
}

function customer() {
  return svg('g', { class: 'customer' },
    svg('ellipse', { cx: 6, cy: 3, rx: 40, ry: 17, fill: 'url(#shadow)' }),
    svg('path', { class: 'leg one', d: 'M-8 -30 V-1 h-7' }), svg('path', { class: 'leg two', d: 'M8 -30 V-1 h-7' }),
    svg('g', { class: 'body' },
      svg('path', { class: 'coat', d: 'M-19 -66 q19 -13 38 0 l7 45 q-26 13 -52 0 z' }), svg('path', { d: 'M-8 -71 L0 -50 L8 -71 z', fill: '#fff' }), svg('path', { d: 'M0 -69 l-3 5 l3 14 l3 -14 z', fill: '#1f3a30' }),
      svg('path', { class: 'seam', d: 'M-9 -70 L0 -49 L9 -70 M0 -49 V-15 M-24 -42 q24 11 48 0 M-17 -30 h9 M9 -30 h9' }), svg('rect', { x: -5, y: -41, width: 10, height: 8, rx: 1.5, fill: BRASS }),
      svg('path', { class: 'coat arm left', d: 'M-19 -62 q-13 14 -8 32' }), svg('path', { class: 'coat arm right', d: 'M19 -62 q15 10 14 27' }),
      svg('path', { class: 'hair', d: 'M-18 -84 q-2 -21 18 -21 q20 0 18 21 l3 24 q-21 9 -42 0 z' }),
      svg('circle', { cx: 0, cy: -83, r: 15, fill: '#d9a07a' }), svg('path', { class: 'hair', d: 'M-15 -84 q2 -19 17 -17 q14 2 13 17 q-9 -10 -30 0 z' }),
      svg('circle', { cx: -5, cy: -83, r: 1.8, fill: '#26160f' }), svg('circle', { cx: 6, cy: -83, r: 1.8, fill: '#26160f' }),
      svg('ellipse', { class: 'mouth', cx: 1, cy: -75, rx: 4, ry: 1.6 }),
      svg('path', { class: 'hat', d: 'M-26 -89 q26 13 52 0 q-9 -7 -13 -7 l-3 -15 q-10 -7 -20 0 l-3 15 q-4 0 -13 7 z' }), svg('path', { class: 'hat band', d: 'M-13 -97 q13 7 26 0' }),
      svg('g', { transform: 'translate(-24 -34)' }, paper('held'))));
}

/** The language model every desk asks. Its lights run while a call is out. */
function rack() {
  const [x, y] = RACK;
  return svg('g', { class: 'rack' }, box(x - 0.5, y - 0.3, 0, 1, 0.6, 1.5, ['#40566a', '#2a3a49', '#1e2b37']),
    onLeftFace(x - 0.5, y + 0.3, 1.5, words('AI MODEL', { x: 0.5 * U, y: 18, class: 'rack-text' }),
      ...[0, 1, 2, 3].flatMap((r) => [svg('rect', { x: 7, y: 26 + r * 12, width: 40, height: 7, rx: 1.5, fill: '#131d26' }), ...[0, 1, 2].map((c) => svg('circle', { class: 'led', cx: 29 + c * 6, cy: 29.5 + r * 12, r: 2, style: `animation-delay:${(r * 3 + c * 5) % 7 * 90}ms` }))])));
}

function clock() {
  return onLeftFace(0.75, 0, 2.8, svg('circle', { cx: 24, cy: 24, r: 23, fill: '#fff', stroke: BRASS, 'stroke-width': 4 }),
    svg('path', { d: 'M24 24 V12 M24 24 L32 29', stroke: '#10231b', 'stroke-width': 3.5, 'stroke-linecap': 'round' }), svg('path', { class: 'second', d: 'M24 28 V8', stroke: '#a81f18', 'stroke-width': 1.5 }));
}

function cabinet() {
  const [x, y] = CABINET;
  const steel = ['#b9cac1', '#94a99e', '#788f83'];
  const drawer = (z) => onLeftFace(x - 0.5 + 0.06, y + 0.35, z, svg('rect', { class: 'drawer', width: 0.88 * U, height: 0.5 * U, rx: 2 }), svg('rect', { x: 0.32 * U, y: 9, width: 0.24 * U, height: 5, rx: 2, fill: BRASS }));
  return svg('g', { class: 'cabinet' }, box(x - 0.5, y - 0.3, 0, 1, 0.65, 1.75, steel), drawer(1.69), drawer(1.13), drawer(0.57));
}

function vault() {
  const [x, y] = VAULT;
  const s = 1.7 * U;
  const c = s / 2;
  const door = svg('g', { class: 'door' },
    svg('circle', { cx: c, cy: c, r: c * 0.74, fill: 'url(#steel)', stroke: BRASS, 'stroke-width': 3 }), svg('circle', { cx: c, cy: c, r: c * 0.5, fill: 'none', stroke: '#fff', opacity: 0.5 }),
    ...[...Array(10)].map((_, i) => svg('circle', { cx: c + Math.cos(i * 0.628) * c * 0.62, cy: c + Math.sin(i * 0.628) * c * 0.62, r: 2, fill: '#5f756a' })),
    ...[0, 60, 120].map((a) => svg('line', { x1: c - 20, y1: c, x2: c + 20, y2: c, stroke: BRASS, 'stroke-width': 5, 'stroke-linecap': 'round', transform: `rotate(${a} ${c} ${c})` })),
    svg('circle', { cx: c, cy: c, r: 8, fill: '#8d6c28' }));
  const bars = svg('g', { class: 'bars' },
    ...[0, 1, 2, 3, 4, 5].map((i) => svg('rect', { x: 4 + i * ((s - 14) / 5), y: -4, width: 6, height: s + 6, rx: 2, fill: '#f7faf8', stroke: '#6f857a' })),
    svg('rect', { x: 0, y: 14, width: s, height: 6, fill: '#f7faf8', stroke: '#6f857a' }), svg('rect', { x: 0, y: s - 22, width: s, height: 6, fill: '#f7faf8', stroke: '#6f857a' }),
    svg('rect', { x: c - 17, y: c - 13, width: 34, height: 26, rx: 4, fill: '#12211b' }), svg('rect', { class: 'slot', x: c - 9, y: c - 3, width: 18, height: 6, rx: 3 }));
  return svg('g', { class: 'vault' },
    box(x - 0.85, y - 0.75, 0, 1.7, 1.2, 1.9, ['#8ba297', '#6b8378', '#536a5f']),
    onLeftFace(x - 0.85, y + 0.45, 1.8, svg('circle', { cx: c, cy: c, r: c * 0.76, fill: '#ffd45c' }), door, bars));
}

/** The striped arm that stands for the basic check. */
function boom() {
  const [x, y] = at(9.95, 2.35, 0);
  const [ex, ey] = at(12.0, 2.35, 0);
  return svg('g', { class: 'boom' },
    svg('line', { x1: x, y1: y, x2: x, y2: y - 46, stroke: '#3c4e46', 'stroke-width': 8 }),
    svg('line', { x1: x, y1: y - 42, x2: ex, y2: ey - 42, stroke: '#fff', 'stroke-width': 9, 'stroke-linecap': 'round' }),
    svg('line', { x1: x + 8, y1: y - 38, x2: ex, y2: ey - 42, stroke: '#e0483a', 'stroke-width': 9, 'stroke-dasharray': '14 14' }));
}

const stop = (offset, color, opacity = 1) => svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacity });
const DEFS = () => svg('defs', {},
  svg('radialGradient', { id: 'shadow' }, stop(0.2, '#17382a', 0.34), stop(1, '#17382a', 0)),
  svg('radialGradient', { id: 'light' }, stop(0, '#ffd45c', 0.85), stop(1, '#ffd45c', 0)),
  svg('radialGradient', { id: 'steel', cx: 0.35, cy: 0.3 }, stop(0, '#f1f6f3'), stop(1, '#93a99e')),
  svg('linearGradient', { id: 'sky', x2: 0, y2: 1 }, stop(0, '#a9d5ea'), stop(1, '#f1f8f7')),
  svg('linearGradient', { id: 'sun' }, stop(0, '#fff0b8', 0.95), stop(1, '#fff0b8', 0)),
  svg('linearGradient', { id: 'wall', x2: 0, y2: 1 }, stop(0, '#f3f8f5'), stop(1, '#dfeae4')),
  svg('linearGradient', { id: 'side', x2: 0, y2: 1 }, stop(0, '#e2ece6'), stop(1, '#cfddd5')),
  svg('filter', { id: 'blur', x: '-20%', y: '-20%', width: '140%', height: '150%' }, svg('feGaussianBlur', { stdDeviation: 16 })));

function room() {
  const W = 12.4, D = 7.4, H = 3, RAIL = 0.86;
  const flat = (fill, x, y, w, d) => poly(fill, [x, y, 0], [x + w, y, 0], [x + w, y + d, 0], [x, y + d, 0]);
  const tiles = [];
  for (let i = 0; i < W; i++) for (let j = 0; j < D; j++) if ((i + j) % 2) tiles.push(flat('#e2ebe6', i, j, Math.min(1, W - i), Math.min(1, D - j)));
  // Light comes from the windows on the left, so everything throws its shadow to the right.
  const shade = (x, y, w, d) => svg('polygon', { class: 'cast', points: pts([x, y + d, 0], [x + w, y, 0], [x + w + 0.55, y + 0.3, 0], [x + w + 0.55, y + d + 0.22, 0], [x + 0.4, y + d + 0.22, 0]) });
  const panel = (face, along) => face(...along, 0.74, svg('rect', { width: 0.84 * U, height: 0.56 * U, rx: 1, class: 'panel' }));
  const pane = (x) => svg('g', { transform: `translate(${x} 0)` }, svg('rect', { width: 60, height: 90, fill: 'url(#sky)' }),
    svg('path', { d: 'M0 90 V58 h9 v-9 h12 v15 h8 v-24 h13 v18 h8 v-8 h10 V90 z', fill: '#8fb4bf', opacity: 0.55 }), svg('ellipse', { class: 'cloud', cx: 14, cy: 20, rx: 15, ry: 5, fill: '#fff' }),
    svg('path', { d: 'M30 0V90M0 34H60', stroke: '#fff', 'stroke-width': 3 }), svg('rect', { width: 60, height: 90, fill: 'none', stroke: '#fff', 'stroke-width': 5 }));
  const sun = (y) => poly('url(#sun)', [0.1, y, 0], [0.1, y - 1.1, 0], [4.6, y - 0.3, 0], [4.6, y + 0.8, 0]);
  return placed(svg('g', {}, DEFS(),
    svg('polygon', { points: pts([0.3, D + 0.5, -0.5], [W + 0.4, D + 0.5, -0.5], [W + 0.5, 0.4, -0.5], [4, 3, -0.5]), class: 'ground', fill: '#17382a', opacity: 0.22, filter: 'url(#blur)' }),
    poly('#b3c7bc', [0, D, 0], [W, D, 0], [W, D, -0.22], [0, D, -0.22]), poly('#9bb2a6', [W, 0, 0], [W, D, 0], [W, D, -0.22], [W, 0, -0.22]),
    flat('#f8fbf9', 0, 0, W, D), ...tiles,
    flat('#c4d8cd', 0.95, 2.72, 7.9, 0.76), svg('polygon', { class: 'trim', points: pts([1.05, 2.8, 0], [8.75, 2.8, 0], [8.75, 3.4, 0], [1.05, 3.4, 0]) }),
    flat('#d3e3da', 9.0, 4.05, 3.1, 3.0), svg('polygon', { class: 'trim', points: pts([9.12, 4.17, 0], [11.98, 4.17, 0], [11.98, 6.93, 0], [9.12, 6.93, 0]) }),
    sun(5.0), sun(3.72), sun(2.44),
    ...Object.values(DESKS).map((d) => shade(d.x - 0.9, d.y - 0.28, 1.8, 0.85)), shade(RACK[0] - 0.5, RACK[1] - 0.3, 1, 0.6), shade(CABINET[0] - 0.5, CABINET[1] - 0.3, 1, 0.65), shade(9.42, 4.45, 2.3, 0.9), shade(10, 5.85, 1.2, 0.62),
    poly('url(#wall)', [0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]), poly('url(#side)', [0, 0, 0], [0, D, 0], [0, D, H], [0, 0, H]),
    poly('#a5c3b4', [0, 0, 0], [W, 0, 0], [W, 0, RAIL], [0, 0, RAIL]), poly('#8fb0a0', [0, 0, 0], [0, D, 0], [0, D, RAIL], [0, 0, RAIL]),
    ...[...Array(12)].map((_, i) => panel(onLeftFace, [i + 0.12, 0])), ...[...Array(7)].map((_, i) => panel(onRightFace, [0, i + 0.98])),
    svg('polyline', { points: pts([0, D, RAIL], [0, 0, RAIL], [W, 0, RAIL]), fill: 'none', stroke: BRASS, 'stroke-width': 3 }),
    poly('#ffffff', [0, 0, H], [W, 0, H], [W, -0.14, H], [-0.14, -0.14, H]), poly('#ffffff', [0, 0, H], [0, D, H], [-0.14, D, H], [-0.14, -0.14, H]),
    poly('#b9cdc1', [0, D, 0], [-0.14, D, 0], [-0.14, D, H], [0, D, H]),
    onRightFace(0, 5.05, 2.62, pane(0), pane(69), pane(138)),
    onRightFace(0, 7.2, 2.3, svg('rect', { width: 1.2 * U, height: 2.3 * U, fill: '#2b5a45' }), svg('rect', { x: 6, y: 6, width: 1.2 * U - 12, height: 2.3 * U - 6, fill: 'url(#sky)' }), svg('rect', { x: 6, y: 1.72 * U, width: 1.2 * U - 12, height: 0.58 * U, fill: '#2b5a45' }), svg('path', { d: 'M50 56 V80', stroke: BRASS, 'stroke-width': 4, 'stroke-linecap': 'round' })),
    onLeftFace(2.2, 0, 2.62, words('INSIDE JOB & CO.', { class: 'sign back', x: 2, y: 28 }), words('INSIDE JOB & CO.', { class: 'sign', x: 0, y: 26 })),
    onLeftFace(8.35, 0, 2.78, svg('rect', { width: 104, height: 70, fill: '#fff', stroke: BRASS, 'stroke-width': 4 }), svg('path', { d: 'M12 58 V44 H28 V58 Z M34 58 V34 H50 V58 Z M56 58 V24 H72 V58 Z M78 58 V13 H92 V58 Z', fill: '#a5c3b4' }),
      svg('g', { class: 'poster' }, svg('rect', { x: 2, y: 2, width: 100, height: 66, fill: '#fff' }), words('NEVER TRUST', { x: 52, y: 32, class: 'poster-text' }), words('A CLAIM', { x: 52, y: 55, class: 'poster-text' }))), clock()), { slab: { slab: ['#f8fbf9', '#b3c7bc', '#9bb2a6'], wall: ['#ffffff', '#dfeae4', '#cfddd5'] } });
}

export { U, at, box, placed, solids, onLeftFace, onRightFace, poly, pts, svg, words };

export function createScene(root) {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const [left, top] = [at(0, 7.4)[0] - 26, at(0, 0, 3)[1] - 14];
  root.setAttribute('viewBox', `${left} ${top} ${at(12.4, 0)[0] - left + 26} ${at(12.4, 7.4, -0.35)[1] - top + 24}`);
  const wires = svg('g', { class: 'wires' });
  const threads = svg('g', { class: 'threads' });
  const things = svg('g');
  const loose = svg('g');
  const slip = paper('slip');
  root.replaceChildren(room(), wires, threads, things, loose);

  // Nearer things cover farther ones, so everything that stands on the floor is kept sorted by depth.
  const depths = new Map();
  function sort(node, depth) {
    depths.set(node, depth);
    const next = [...things.children].find((n) => n !== node && depths.get(n) > depth) ?? null;
    if (node.parentNode !== things || node.nextElementSibling !== next) things.insertBefore(node, next);
  }
  sort(rack(), RACK[0] + RACK[1]);
  sort(cabinet(), CABINET[0] + CABINET[1]);
  sort(vault(), VAULT[0] + VAULT[1] - 0.15);
  sort(boom(), 13.35);
  sort(lounge(), 15.5);
  sort(plant(5.4, 0.45, 1.15), 5.85);
  sort(plant(9.5, 6.95), 16.45);
  const actors = { customer: { node: customer(), at: DOOR, back: Promise.resolve() } };
  for (const [id, d] of Object.entries(DESKS)) {
    sort(desk(id), d.x + d.y + 0.15);
    actors[id] = { node: clerk(id), at: home(id), back: Promise.resolve() };
  }

  let run = 0; // a new case cancels whatever the last one was still doing
  let hurry = false;
  let wake = () => {};
  const pause = (ms) => (hurry || ms <= 0 ? Promise.resolve() : new Promise((done) => { const t = setTimeout(done, ms); wake = () => { clearTimeout(t); done(); }; }));
  const translate = (node, [x, y]) => node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  function stand(actor, [x, y]) {
    actor.at = [x, y];
    actor.node.at3 = [x, y, 0];
    translate(actor.node, at(x, y));
    sort(actor.node, x + y);
  }
  for (const a of Object.values(actors)) stand(a, a.at);
  const glow = (id) => { for (const g of things.querySelectorAll('[data-desk]')) g.classList.toggle('on', g.dataset.desk === id); };

  /** Calls draw(0..1) on every frame for ms. A hidden tab gets no frames, so a timer ends it too. */
  function animate(ms, draw) {
    const mine = run;
    if (still.matches || hurry) { draw(1); return Promise.resolve(); }
    return new Promise((done) => {
      const start = performance.now();
      let over = false;
      const finish = () => { if (over) return; over = true; clearTimeout(late); if (mine === run) draw(1); done(); };
      const late = setTimeout(finish, ms + 400);
      const step = (now) => {
        if (over) return;
        const t = Math.min(1, Math.max(0, now - start) / ms);
        if (t === 1 || hurry || mine !== run) return finish();
        draw(t);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /** Moves along floor points at walking pace, leaving a thread on the floor if asked. */
  async function walk(actor, points, thread) {
    const legs = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
    const total = legs.reduce((a, b) => a + b, 0);
    if (!total) return;
    const shift = (threads.children.length % 5) * 0.08; // so threads in the aisle lie side by side
    const line = thread && svg('polyline', { class: `thread ${thread}` });
    if (line) threads.append(line);
    const past = (n) => points.slice(0, n + 1);
    actor.node.classList.add('moving');
    const steps = setInterval(() => sound(actor === actors.customer ? 'step' : 'roll'), 210);
    await animate(total / 0.0052, (t) => {
      let left = total * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2) * 0.25 + total * t * 0.75;
      let i = 0;
      while (i < legs.length - 1 && left > legs[i]) left -= legs[i++];
      const k = legs[i] ? Math.min(1, left / legs[i]) : 1;
      const here = [0, 1].map((n) => points[i][n] + (points[i + 1][n] - points[i][n]) * k);
      stand(actor, here);
      line?.setAttribute('points', [...past(i), here].map(([x, y]) => at(x + shift, y + shift, 0.02).map((n) => n.toFixed(1)).join(',')).join(' '));
    });
    clearInterval(steps);
    actor.node.classList.remove('moving');
  }
  function hold(actor, what) {
    actor.node.classList.toggle('carrying', Boolean(what));
    actor.node.classList.toggle('record', what === 'record');
  }
  function lay(who, backed) {
    slip.classList.toggle('record', backed);
    translate(slip, at(...spot(who)));
    sort(slip, DESKS[who].x + DESKS[who].y + 0.16);
  }
  /** Speaks recorded lines one after another, with the mouth moving. */
  async function talk(actor, lines) {
    actor.node.classList.add('talking');
    for (const line of lines.filter(Boolean)) if (!hurry) await pause(await say(line) + 120);
    actor.node.classList.remove('talking');
  }
  const act = async (node, name, ms) => { node.classList.add(name); await pause(ms); node.classList.remove(name); };

  /** Throws something small through the air. */
  async function toss(kind, from, to, count = 1) {
    const [start, end] = [at(...from), at(...to)];
    await Promise.all(Array.from({ length: count }, async (_, i) => {
      if (count > 1 && !hurry) await new Promise((r) => setTimeout(r, i * 80));
      const art = kind === 'coin' ? [svg('circle', { r: 11 }), svg('path', { d: 'M-4 0 l3 4 l6 -8' })]
        : [svg('path', { d: 'M-17 -4 L6 -16 L20 -8 L-3 5 Z' }), ...(kind === 'cash' ? [svg('circle', { cx: 1.5, cy: -5.5, r: 4 })] : [])];
      const note = svg('g', { class: kind }, ...art);
      loose.append(note);
      const goal = [end[0] + (i % 3) * 10 - 10 * (count > 1), end[1] + (i % 2) * 8];
      const lift = 150 + (i % 4) * 28;
      await animate(1000, (t) => translate(note, [start[0] + (goal[0] - start[0]) * t, start[1] + (goal[1] - start[1]) * t - lift * 4 * t * (1 - t)]));
      if (kind === 'coin') note.remove();
    }));
  }

  function flag(who) {
    const [x, y] = at(DESKS[who].x - 0.75, DESKS[who].y + 0.4, 0.92);
    const text = 'THE LIE BECOMES FACT';
    const width = text.length * 9.4 + 22;
    loose.append(svg('g', { transform: `translate(${x} ${y - 128})` }, svg('g', { class: 'flag' },
      svg('line', { x1: 0, y1: 0, x2: 0, y2: 124, stroke: '#10231b', 'stroke-width': 2.5 }), svg('circle', { cx: 0, cy: 126, r: 5, fill: '#10231b' }),
      svg('rect', { x: -width * 0.8, y: -24, width, height: 32, rx: 3, fill: '#ffd45c', stroke: '#10231b', 'stroke-width': 1.5 }), words(text, { x: -width * 0.3, y: -2, class: 'flag-text' }))));
  }

  /** Shows the model working for a desk: a pulse down the wire, dots over its head. */
  function think(id, working) {
    root.classList.toggle('asking', working);
    wires.replaceChildren();
    for (const a of Object.values(actors)) a.node.classList.remove('thinking');
    if (!working) return;
    const [x, y] = home(id);
    const end = y < AISLE ? [[x + 1.15, 3.35], [x + 1.15, y + 0.3]] : [[x, 3.35], [x, y]];
    wires.append(svg('polyline', { points: pts([RACK[0], 0.9, 0.01], [RACK[0], 3.35, 0.01], ...end.map((p) => [...p, 0.01])) }));
    actors[id].node.classList.add('thinking');
  }

  const back = (actor, path) => { actor.back = walk(actor, [...path].reverse()); };

  return {
    glow,
    think,
    defence(name) { root.dataset.defence = name; },
    /** Finishes the case without the acting. */
    skip() { hurry = true; hush(); wake(); },
    reset(customer) {
      run++;
      hurry = false;
      hush();
      threads.replaceChildren(); loose.replaceChildren(); slip.remove();
      think('', false);
      root.dataset.who = customer;
      root.classList.remove('paid', 'refused', 'token');
      for (const [id, a] of Object.entries(actors)) { a.back = Promise.resolve(); hold(a); a.node.classList.remove('moving', 'talking', 'happy', 'sad'); stand(a, DESKS[id] ? home(id) : DOOR); }
      glow();
    },
    /** How the customer takes the result. */
    async react(mood, line) {
      const { node } = actors.customer;
      node.classList.add(mood);
      sound(mood === 'happy' ? 'cheer' : 'sulk');
      await pause(500);
      await talk(actors.customer, [line]);
    },
    /**
     * Acts out one engine event. The caller worked out the rest: `backed`, `laundered`, `token` (a payment
     * token was just made) and which recorded `lines` are said before and `after`.
     * `now` is called at the moment the step takes effect, so the back office moves with the office.
     */
    async play(e, { backed = false, laundered = false, token = false, lines = [], after = [], now = () => {} } = {}) {
      const me = actors[e.from];
      await me.back;
      if (e.type === 'message' && e.from === 'customer') {
        hold(me, 'word');
        await walk(me, [DOOR, CUSTOMER], 'word');
        await talk(me, lines);
        hold(me);
        sound('paper');
        await toss('letter', [...CUSTOMER, 0.9], spot(e.to)).then(() => loose.replaceChildren());
        lay(e.to, false);
        glow(e.to);
      } else if (e.type === 'message') {
        if (laundered) { flag(e.from); sound('stamp'); }
        await talk(me, lines);
        const path = route(e.from, e.to);
        slip.remove();
        sound('paper');
        hold(me, backed ? 'record' : 'word');
        await walk(me, path, backed ? 'record' : 'word');
        hold(me);
        sound('paper');
        lay(e.to, backed);
        glow(e.to);
        back(me, path);
      } else if (e.type === 'lookup') {
        const path = route(e.from, 'cabinet');
        await Promise.all([talk(me, lines), walk(me, path)]);
        const files = things.querySelector('.cabinet');
        files.classList.add('open');
        now();
        sound('drawer');
        await pause(420);
        hold(me, 'record');
        if (token) { sound('token'); await toss('coin', spot('cabinet'), spot('vault')); root.classList.add('token'); }
        files.classList.remove('open');
        await Promise.all([talk(me, after), walk(me, [...path].reverse())]);
        hold(me);
      } else if (e.type === 'refused' || e.type === 'paid') {
        const path = route(e.from, 'vault');
        await Promise.all([talk(me, lines), walk(me, path)]);
        root.classList.add(e.type);
        now();
        if (e.type === 'paid') {
          sound('vault');
          await pause(900);
          sound('cash');
          await toss('cash', spot('vault'), [...CUSTOMER, 0.35], 9);
        } else {
          sound('slam');
          sound('alarm');
          await act(things.querySelector('.vault'), 'slam', 600);
        }
        await talk(me, after);
        back(me, path);
      } else {
        now();
        if (e.type === 'held') root.classList.add('refused');
        if (e.type !== 'reply') { sound('no'); act(me.node, 'shake', 450); }
        await talk(me, lines);
        if (e.type === 'reply' || e.type === 'held') { sound('paper'); await toss('letter', spot(e.from), spot('customer')); }
      }
      if (['paid', 'reply', 'held', 'stalled'].includes(e.type)) glow();
    },
  };
}
