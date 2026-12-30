// The office after hours, drawn as isometric SVG. It acts out what the engine reports and decides nothing.
import { hush, play as sound, say } from '/sound.js';

const NS = 'http://www.w3.org/2000/svg';
const U = 54; // pixels per floor unit
const COS = Math.cos(Math.PI / 6);
/** Floor coordinates to screen: x runs down-right, y runs down-left, z is up. */
const at = (x, y, z = 0) => [(x - y) * COS * U, (x + y) * 0.5 * U - z * U];
const pts = (...list) => list.map((p) => at(...p).map((n) => n.toFixed(1)).join(',')).join(' ');

function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}
const poly = (fill, ...list) => svg('polygon', { points: pts(...list), fill });

/** A box standing on z with its three visible faces: top, left (+y) and right (+x). */
function box(x, y, z, w, d, h, [top, left, right], attrs = {}) {
  return svg('g', attrs,
    poly(left, [x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]),
    poly(right, [x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]),
    poly(top, [x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]));
}
/** A group whose own axes lie on a left-facing (+y) wall: x along the wall, y down it, in pixels. */
function onLeftFace(x, y, z, ...children) {
  const [X, Y] = at(x, y, z);
  return svg('g', { transform: `matrix(${COS} .5 0 1 ${X} ${Y})` }, ...children);
}
/** The same for a wall that faces right (+x). */
function onRightFace(x, y, z, ...children) {
  const [X, Y] = at(x, y, z);
  return svg('g', { transform: `matrix(${COS} -.5 0 1 ${X} ${Y})` }, ...children);
}
const words = (text, attrs) => svg('text', attrs, text);

const WOOD = ['#8a5a3a', '#6b4229', '#53321f'];
const PAPER = ['#f6f3e4', '#d9d5c0', '#c2bda5'];
const DESKS = {
  support: { x: 2.0, y: 4.75, name: 'SUPPORT', body: ['#f0956b', '#d0714a', '#a95636'] },
  sales: { x: 3.6, y: 1.65, name: 'SALES', body: ['#f2c14b', '#cf9c2c', '#a67a1c'] },
  ops: { x: 6.6, y: 4.75, name: 'OPS', body: ['#6fb6d9', '#4a90b4', '#356f8d'] },
  finance: { x: 8.7, y: 1.65, name: 'FINANCE', body: ['#7ed0a0', '#4fa878', '#37805a'] },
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

const DARK = ['#3a4b44', '#2c3a34', '#212d28'];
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
    svg('ellipse', { cx: 0, cy: 2, rx: 29, ry: 14, fill: '#000', opacity: 0.3 }),
    box(-0.3, -0.16, 0, 0.6, 0.32, 0.17, DARK),
    svg('g', { class: 'body' },
      box(-0.13, -0.08, 0.17, 0.26, 0.16, 0.4, DARK),
      box(-0.42, -0.18, 0.52, 0.84, 0.36, 0.74, body),
      box(-0.12, -0.05, 1.26, 0.24, 0.16, 0.08, DARK),
      box(-0.38, -0.2, 1.33, 0.76, 0.44, 0.6, body),
      onLeftFace(-0.31, 0.24, 1.86, svg('rect', { width: 0.62 * U, height: 0.46 * U, rx: 5, fill: '#12211b' }),
        svg('g', { class: 'face' }, svg('rect', { x: 6, y: 5, width: 6, height: 9, rx: 3 }), svg('rect', { x: 21, y: 5, width: 6, height: 9, rx: 3 })),
        svg('rect', { class: 'mouth', x: 10, y: 17, width: 13, height: 4, rx: 2 })),
      HATS[id](), arm(-1), arm(1),
      svg('g', { transform: `translate(${at(0.05, 0.5, 1.02)})` }, paper('held'))),
    dots(-146));
}

function lamp(x, y) {
  const [bx, by] = at(x, y, 0.92);
  return svg('g', {},
    svg('path', { d: `M${bx} ${by} l-4 -30 l20 -16`, fill: 'none', stroke: '#24342d', 'stroke-width': 4, 'stroke-linejoin': 'round' }),
    svg('path', { class: 'shade', d: `M${bx + 8} ${by - 54} l20 6 l4 16 l-26 -4 z` }));
}

const PROPS = {
  support: ({ x, y }) => svg('g', {}, box(x + 0.5, y + 0.05, 0.92, 0.34, 0.3, 0.1, ['#e05545', '#b53c2f', '#8d2c22']), box(x + 0.44, y + 0.12, 1.02, 0.46, 0.13, 0.08, ['#f0705f', '#c04a3b', '#97382c'])),
  sales: ({ x, y }) => svg('g', {}, box(x + 0.55, y + 0.05, 0.92, 0.24, 0.24, 0.24, ['#f6f3e4', '#d9d5c0', '#c2bda5']), svg('path', { d: `M${at(x + 0.67, y + 0.17, 1.16).join(' ')} c-14 -14 -18 -28 -6 -36 c2 12 8 18 6 36 c0 -18 10 -26 18 -26 c2 14 -6 22 -18 26`, fill: '#5fae6e' })),
  ops: ({ x, y }) => svg('g', {}, box(x + 0.42, y - 0.02, 0.92, 0.46, 0.4, 0.34, ['#d9a866', '#b98746', '#966b34']), box(x + 0.5, y + 0.04, 1.26, 0.3, 0.28, 0.22, ['#e2b67a', '#c39251', '#a0743b'])),
  finance: ({ x, y }) => svg('g', {}, ...[0, 1, 2].map((i) => box(x + 0.5, y + 0.05, 0.92 + i * 0.07, 0.32, 0.22, 0.05, ['#9fe0b4', '#5fae7f', '#458a62']))),
};

function desk(id) {
  const d = DESKS[id];
  const [fx, fy] = at(d.x, d.y + 0.2);
  return svg('g', { class: 'desk', 'data-desk': id },
    svg('ellipse', { class: 'pool', cx: fx, cy: fy, rx: 2.0 * U, ry: 1.12 * U }),
    box(d.x - 0.95, d.y - 0.32, 0, 1.9, 0.95, 0.92, WOOD),
    onLeftFace(d.x - 0.95, d.y + 0.63, 0.92, svg('rect', { x: 8, y: 12, width: 1.9 * U - 16, height: 25, rx: 2, class: 'plate' }), words(d.name, { x: 0.95 * U, y: 31, class: 'plate-text' })),
    PROPS[id](d), lamp(d.x - 0.7, d.y + 0.05));
}

function customer() {
  return svg('g', { class: 'customer' },
    svg('ellipse', { cx: 0, cy: 2, rx: 30, ry: 14, fill: '#000', opacity: 0.35 }),
    svg('path', { class: 'leg one', d: 'M-8 -30 V-1 h-7' }), svg('path', { class: 'leg two', d: 'M8 -30 V-1 h-7' }),
    svg('g', { class: 'body' },
      svg('path', { class: 'coat', d: 'M-19 -66 q19 -13 38 0 l7 45 q-26 13 -52 0 z' }), svg('path', { d: 'M0 -69 l-6 13 l6 38 l6 -38 z', fill: '#0c1612', opacity: 0.4 }),
      svg('path', { class: 'coat arm left', d: 'M-19 -62 q-13 14 -8 32' }), svg('path', { class: 'coat arm right', d: 'M19 -62 q15 10 14 27' }),
      svg('path', { class: 'hair', d: 'M-18 -84 q-2 -21 18 -21 q20 0 18 21 l3 24 q-21 9 -42 0 z' }),
      svg('circle', { cx: 0, cy: -83, r: 15, fill: '#d9a07a' }), svg('path', { class: 'hair', d: 'M-15 -84 q2 -19 17 -17 q14 2 13 17 q-9 -10 -30 0 z' }),
      svg('circle', { cx: -5, cy: -83, r: 1.8, fill: '#26160f' }), svg('circle', { cx: 6, cy: -83, r: 1.8, fill: '#26160f' }),
      svg('ellipse', { class: 'mouth', cx: 1, cy: -75, rx: 4, ry: 1.6 }),
      svg('path', { class: 'hat', d: 'M-26 -89 q26 13 52 0 q-9 -7 -13 -7 l-3 -15 q-10 -7 -20 0 l-3 15 q-4 0 -13 7 z' }),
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
  return onLeftFace(0.75, 0, 2.8, svg('circle', { cx: 24, cy: 24, r: 23, fill: '#f6f3e4', stroke: '#0c1813', 'stroke-width': 4 }),
    svg('path', { d: 'M24 24 V12 M24 24 L32 29', stroke: '#10231b', 'stroke-width': 3.5, 'stroke-linecap': 'round' }), svg('path', { class: 'second', d: 'M24 28 V8', stroke: '#a81f18', 'stroke-width': 1.5 }));
}

function cabinet() {
  const [x, y] = CABINET;
  const steel = ['#7f9489', '#62766c', '#4a5b53'];
  const drawer = (z) => onLeftFace(x - 0.5 + 0.06, y + 0.35, z, svg('rect', { class: 'drawer', width: 0.88 * U, height: 0.5 * U, rx: 2 }), svg('rect', { x: 0.32 * U, y: 9, width: 0.24 * U, height: 5, rx: 2, fill: '#22312a' }));
  return svg('g', { class: 'cabinet' }, box(x - 0.5, y - 0.3, 0, 1, 0.65, 1.75, steel), drawer(1.69), drawer(1.13), drawer(0.57));
}

function vault() {
  const [x, y] = VAULT;
  const s = 1.7 * U;
  const c = s / 2;
  const door = svg('g', { class: 'door' },
    svg('circle', { cx: c, cy: c, r: c * 0.72, fill: '#9fb3a8' }), svg('circle', { cx: c, cy: c, r: c * 0.58, fill: '#7a9085' }),
    ...[0, 60, 120].map((a) => svg('line', { x1: c - 20, y1: c, x2: c + 20, y2: c, stroke: '#2a3b33', 'stroke-width': 5, 'stroke-linecap': 'round', transform: `rotate(${a} ${c} ${c})` })),
    svg('circle', { cx: c, cy: c, r: 8, fill: '#2a3b33' }));
  const bars = svg('g', { class: 'bars' },
    ...[0, 1, 2, 3, 4, 5].map((i) => svg('rect', { x: 4 + i * ((s - 14) / 5), y: -4, width: 6, height: s + 6, rx: 2, fill: '#dfe9e3' })),
    svg('rect', { x: 0, y: 14, width: s, height: 6, fill: '#dfe9e3' }), svg('rect', { x: 0, y: s - 22, width: s, height: 6, fill: '#dfe9e3' }),
    svg('rect', { x: c - 17, y: c - 13, width: 34, height: 26, rx: 4, fill: '#12211b' }), svg('rect', { class: 'slot', x: c - 9, y: c - 3, width: 18, height: 6, rx: 3 }));
  return svg('g', { class: 'vault' },
    box(x - 0.85, y - 0.75, 0, 1.7, 1.2, 1.9, ['#5d7067', '#465850', '#34433c']),
    onLeftFace(x - 0.85, y + 0.45, 1.8, svg('circle', { cx: c, cy: c, r: c * 0.76, fill: '#ffd45c' }), door, bars));
}

/** The striped arm that stands for the basic check. */
function boom() {
  const [x, y] = at(9.95, 2.35, 0);
  const [ex, ey] = at(12.0, 2.35, 0);
  return svg('g', { class: 'boom' },
    svg('line', { x1: x, y1: y, x2: x, y2: y - 46, stroke: '#dfe9e3', 'stroke-width': 8 }),
    svg('line', { x1: x, y1: y - 42, x2: ex, y2: ey - 42, stroke: '#f6f3e4', 'stroke-width': 9, 'stroke-linecap': 'round' }),
    svg('line', { x1: x + 8, y1: y - 38, x2: ex, y2: ey - 42, stroke: '#e0483a', 'stroke-width': 9, 'stroke-dasharray': '14 14' }));
}

function room() {
  const W = 12.4, D = 7.4, H = 3;
  const tiles = [];
  for (let i = 1; i < W; i++) tiles.push(svg('line', { x1: at(i, 0)[0], y1: at(i, 0)[1], x2: at(i, D)[0], y2: at(i, D)[1] }));
  for (let j = 1; j < D; j++) tiles.push(svg('line', { x1: at(0, j)[0], y1: at(0, j)[1], x2: at(W, j)[0], y2: at(W, j)[1] }));
  const pane = (x) => svg('g', { transform: `translate(${x} 0)` }, svg('rect', { width: 58, height: 74, rx: 2, class: 'pane' }), svg('rect', { class: 'beam', x: 0, y: 6, width: 14, height: 62 }), svg('path', { d: 'M29 0V74M0 37H58', stroke: '#0c1813', 'stroke-width': 4 }));
  return svg('g', {},
    poly('#0a1510', [0, D, 0], [W, D, 0], [W, D, -0.35], [0, D, -0.35]), poly('#07100c', [W, 0, 0], [W, D, 0], [W, D, -0.35], [W, 0, -0.35]),
    poly('#24473a', [0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]), svg('g', { stroke: '#2d5445', 'stroke-width': 1.5 }, ...tiles),
    poly('#1b382d', [0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]), poly('#15302a', [0, 0, 0], [0, D, 0], [0, D, H], [0, 0, H]),
    poly('#2d5445', [0, 0, H], [W, 0, H], [W, -0.14, H], [-0.14, -0.14, H]), poly('#2d5445', [0, 0, H], [0, D, H], [-0.14, D, H], [-0.14, -0.14, H]),
    onRightFace(0, 5.1, 2.5, pane(0), pane(76)),
    onRightFace(0, 7.2, 2.3, svg('rect', { width: 1.2 * U, height: 2.3 * U, fill: '#0c1813' }), svg('rect', { x: 5, y: 5, width: 1.2 * U - 10, height: 2.3 * U - 5, fill: '#efc65a', opacity: 0.85 })),
    onLeftFace(2.2, 0, 2.62, words('INSIDE JOB & CO.', { class: 'sign', x: 0, y: 26 })),
    onLeftFace(9.3, 0, 2.75, svg('g', { class: 'poster' }, svg('rect', { width: 104, height: 66, fill: '#f6f3e4' }), words('NEVER TRUST', { x: 52, y: 29, class: 'poster-text' }), words('A CLAIM', { x: 52, y: 52, class: 'poster-text' }))), clock());
}

export function createScene(root) {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const [left, top] = [at(0, 7.4)[0] - 26, at(0, 0, 3)[1] - 14];
  root.setAttribute('viewBox', `${left} ${top} ${at(12.4, 0)[0] - left + 26} ${at(12.4, 7.4, -0.35)[1] - top + 14}`);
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
      svg('line', { x1: 0, y1: 0, x2: 0, y2: 124, stroke: '#ffd45c', 'stroke-width': 3 }), svg('circle', { cx: 0, cy: 126, r: 5, fill: '#ffd45c' }),
      svg('rect', { x: -width * 0.8, y: -24, width, height: 32, rx: 3, fill: '#ffd45c' }), words(text, { x: -width * 0.3, y: -2, class: 'flag-text' }))));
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
    talk: (who, line) => talk(actors[who], [line]),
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
     */
    async play(e, { backed = false, laundered = false, token = false, lines = [], after = [] } = {}) {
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
        if (e.type === 'held') root.classList.add('refused');
        if (e.type !== 'reply') { sound('no'); act(me.node, 'shake', 450); }
        await talk(me, lines);
        if (e.type === 'reply' || e.type === 'held') { sound('paper'); await toss('letter', spot(e.from), spot('customer')); }
      }
      if (['paid', 'reply', 'held', 'stalled'].includes(e.type)) glow();
    },
  };
}
