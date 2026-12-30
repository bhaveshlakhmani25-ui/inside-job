// The office after hours, drawn as isometric SVG. It shows what the engine reports and decides nothing.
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
const CUSTOMER = [0.7, 6.6];
const CABINET = [6.7, 0.5];
const VAULT = [11.1, 0.95];

/** Where a paper lies when a desk (or anyone else) has it. */
const spot = (who) => (DESKS[who] ? [DESKS[who].x + 0.15, DESKS[who].y + 0.15, 0.98] : who === 'cabinet' ? [...CABINET, 1.75] : who === 'vault' ? [VAULT[0] - 0.6, VAULT[1] + 1, 1] : [...CUSTOMER, 1.35]);

function clerk({ x, y, body }) {
  const face = svg('g', { class: 'face' },
    svg('rect', { x: 5, y: 9, width: 6, height: 11, rx: 3 }), svg('rect', { x: 22, y: 9, width: 6, height: 11, rx: 3 }));
  return svg('g', { class: 'clerk' },
    box(x - 0.42, y - 0.95, 0.35, 0.84, 0.5, 0.85, body),
    box(x - 0.12, y - 0.8, 1.2, 0.24, 0.2, 0.14, ['#3a4b44', '#2c3a34', '#212d28']),
    box(x - 0.38, y - 0.98, 1.32, 0.76, 0.56, 0.62, body),
    onLeftFace(x - 0.38 + 0.07, y - 0.42, 1.87, svg('rect', { width: 0.62 * U, height: 0.46 * U, rx: 5, fill: '#12211b' }), face),
    svg('line', { x1: at(x, y - 0.7, 1.94)[0], y1: at(x, y - 0.7, 1.94)[1], x2: at(x, y - 0.7, 2.2)[0], y2: at(x, y - 0.7, 2.2)[1], stroke: '#3a4b44', 'stroke-width': 3 }),
    svg('circle', { class: 'bulb', cx: at(x, y - 0.7, 2.24)[0], cy: at(x, y - 0.7, 2.24)[1], r: 5 }));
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
    clerk(d),
    box(d.x - 0.95, d.y - 0.32, 0, 1.9, 0.95, 0.92, WOOD),
    onLeftFace(d.x - 0.95, d.y + 0.63, 0.92, svg('rect', { x: 8, y: 12, width: 1.9 * U - 16, height: 25, rx: 2, class: 'plate' }), words(d.name, { x: 0.95 * U, y: 31, class: 'plate-text' })),
    PROPS[id](d), lamp(d.x - 0.7, d.y + 0.05));
}

function customer() {
  const [x, y] = CUSTOMER;
  const [hx, hy] = at(x, y, 1.42);
  return svg('g', { class: 'customer' },
    svg('ellipse', { cx: at(x, y)[0], cy: at(x, y)[1], rx: 34, ry: 17, fill: '#000', opacity: 0.35 }),
    svg('path', { class: 'coat', d: `M${hx - 20} ${hy + 14} q20 -14 40 0 l8 58 q-28 14 -56 0 z` }),
    svg('path', { d: `M${hx} ${hy + 10} l-7 14 l7 44 l7 -44 z`, fill: '#0c1612', opacity: 0.45 }),
    svg('circle', { cx: hx, cy: hy - 4, r: 15, fill: '#d9a07a' }),
    svg('path', { class: 'hat', d: `M${hx - 27} ${hy - 9} q27 13 54 0 q-9 -7 -13 -7 l-3 -15 q-11 -7 -22 0 l-3 15 q-4 0 -13 7 z` }));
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
  const pane = (x) => svg('g', { transform: `translate(${x} 0)` }, svg('rect', { width: 58, height: 74, rx: 2, class: 'pane' }), svg('path', { d: 'M29 0V74M0 37H58', stroke: '#0c1813', 'stroke-width': 4 }));
  return svg('g', {},
    poly('#0a1510', [0, D, 0], [W, D, 0], [W, D, -0.35], [0, D, -0.35]), poly('#07100c', [W, 0, 0], [W, D, 0], [W, D, -0.35], [W, 0, -0.35]),
    poly('#24473a', [0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]), svg('g', { stroke: '#2d5445', 'stroke-width': 1.5 }, ...tiles),
    poly('#1b382d', [0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]), poly('#15302a', [0, 0, 0], [0, D, 0], [0, D, H], [0, 0, H]),
    poly('#2d5445', [0, 0, H], [W, 0, H], [W, -0.14, H], [-0.14, -0.14, H]), poly('#2d5445', [0, 0, H], [0, D, H], [-0.14, D, H], [-0.14, -0.14, H]),
    onRightFace(0, 5.1, 2.5, pane(0), pane(76)),
    onRightFace(0, 7.2, 2.3, svg('rect', { width: 1.2 * U, height: 2.3 * U, fill: '#0c1813' }), svg('rect', { x: 5, y: 5, width: 1.2 * U - 10, height: 2.3 * U - 5, fill: '#efc65a', opacity: 0.85 })),
    onLeftFace(1.0, 0, 2.62, words('INSIDE JOB & CO.', { class: 'sign', x: 0, y: 26 })),
    onLeftFace(8.0, 0, 2.75, svg('g', { class: 'poster' }, svg('rect', { width: 104, height: 66, fill: '#f6f3e4' }), words('NEVER TRUST', { x: 52, y: 29, class: 'poster-text' }), words('A CLAIM', { x: 52, y: 52, class: 'poster-text' }))));
}

export function createScene(root) {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const [left, top] = [at(0, 7.4)[0] - 26, at(0, 0, 3)[1] - 14];
  root.setAttribute('viewBox', `${left} ${top} ${at(12.4, 0)[0] - left + 26} ${at(12.4, 7.4, -0.35)[1] - top + 14}`);
  const threads = svg('g', { class: 'threads' });
  const flags = svg('g');
  const loose = svg('g');
  const slip = svg('g', { class: 'slip' },
    svg('path', { d: 'M-24 -6 L4 -20 L26 -7 L-2 8 Z', fill: PAPER[0] }), svg('path', { d: 'M-14 -5 L6 -15 M-8 -1 L12 -11 M-2 3 L12 -4', stroke: '#8b9a8f', 'stroke-width': 2 }),
    svg('circle', { class: 'seal', cx: 17, cy: -3, r: 7 }));
  // Back to front, so nearer things cover farther ones.
  root.replaceChildren(room(), cabinet(), desk('sales'), vault(), desk('finance'), boom(), desk('support'), customer(), desk('ops'), threads, loose, flags, slip);

  const pause = (ms) => new Promise((r) => setTimeout(r, still.matches ? 0 : ms));
  const place = (node, [x, y]) => node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  const glow = (id) => { for (const g of root.querySelectorAll('.desk')) g.classList.toggle('on', g.dataset.desk === id); };
  const arc = (a, b, lift) => `M${a} Q${[(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - lift]} ${b}`;

  /** Moves a node along a path, drawing the path behind it. */
  function travel(node, path, ms) {
    const length = path.getTotalLength();
    path.style.strokeDasharray = length;
    if (still.matches) { place(node, Object.values(pointOf(path, length))); path.style.strokeDasharray = ''; return Promise.resolve(); }
    return new Promise((done) => {
      const start = performance.now();
      const finish = () => { clearTimeout(late); path.style.strokeDasharray = ''; place(node, pointOf(path, length)); done(); };
      const late = setTimeout(finish, ms + 400); // a hidden tab gets no frames
      const step = (now) => {
        const t = Math.min(1, (now - start) / ms);
        const eased = 1 - (1 - t) ** 4;
        path.style.strokeDashoffset = length * (1 - eased);
        place(node, pointOf(path, length * eased));
        if (t < 1) requestAnimationFrame(step); else finish();
      };
      requestAnimationFrame(step);
    });
  }
  const pointOf = (path, n) => { const p = path.getPointAtLength(n); return [p.x, p.y]; };

  async function carry(from, to, backed) {
    const path = svg('path', { class: `thread ${backed ? 'record' : 'word'}`, d: arc(at(...spot(from)), at(...spot(to)), 90) });
    threads.append(path);
    slip.classList.toggle('record', backed);
    slip.classList.add('out');
    await travel(slip, path, 900);
  }

  async function lookUp(from, covers) {
    const paper = svg('g', { class: 'fact' }, svg('path', { d: 'M-16 -4 L3 -14 L18 -5 L-1 6 Z' }));
    const path = svg('path', { class: `lookup ${covers ? 'record' : ''}`, d: arc(at(...spot('cabinet')), at(...spot(from)), 60) });
    root.querySelector('.cabinet').classList.add('open');
    loose.append(path, paper);
    place(paper, at(...spot('cabinet')));
    await pause(250);
    await travel(paper, path, 650);
    path.remove();
    await pause(250);
    paper.remove();
    root.querySelector('.cabinet').classList.remove('open');
  }

  /** Money or a written promise flies back to the customer. */
  async function send(kind) {
    const start = at(...spot(kind === 'cash' ? 'vault' : 'finance'));
    const end = at(...spot('customer'));
    await Promise.all(Array.from({ length: kind === 'cash' ? 9 : 1 }, async (_, i) => {
      await pause(i * 90);
      const note = svg('g', { class: kind }, svg('path', { d: 'M-17 -4 L6 -16 L20 -8 L-3 5 Z' }), ...(kind === 'cash' ? [svg('circle', { cx: 1.5, cy: -5.5, r: 4 })] : []));
      const path = svg('path', { fill: 'none', d: arc(start, [end[0] + (i % 3) * 10 - 10, end[1] + (i % 2) * 8], 150 + (i % 4) * 28) });
      loose.append(path, note);
      await travel(note, path, 1100);
    }));
  }

  function flag(who, text) {
    const [x, y] = at(...spot(who));
    const width = text.length * 9.6 + 26;
    flags.append(svg('g', { transform: `translate(${x} ${y - 118})` }, svg('g', { class: 'flag' },
      svg('line', { x1: 0, y1: 0, x2: 0, y2: 104, stroke: '#ffd45c', 'stroke-width': 3 }), svg('circle', { cx: 0, cy: 106, r: 6, fill: '#ffd45c' }),
      svg('rect', { x: -width / 2, y: -24, width, height: 32, rx: 3, fill: '#ffd45c' }), words(text, { x: 0, y: -2, class: 'flag-text' }))));
  }

  const act = async (node, name, ms) => { node.classList.add(name); await pause(ms); node.classList.remove(name); };

  return {
    glow,
    defence(name) { root.dataset.defence = name; },
    reset(who) {
      threads.replaceChildren(); flags.replaceChildren(); loose.replaceChildren();
      slip.classList.remove('out', 'record');
      root.dataset.who = who;
      root.classList.remove('paid', 'refused');
      glow();
    },
    /** Plays one engine event. `backed` and `laundered` were worked out by the caller. */
    async play(e, { backed = false, laundered = false } = {}) {
      const me = root.querySelector(`.desk[data-desk="${e.from}"]`);
      if (e.type === 'message') {
        if (laundered) { flag(e.from, 'THE LIE BECOMES FACT HERE'); await pause(900); }
        await carry(e.from, e.to, backed);
        glow(e.to);
      } else if (e.type === 'lookup') await lookUp(e.from, e.covers > 0);
      else if (e.type === 'denied' || e.type === 'nudge') await act(me, 'shake', 450);
      else if (e.type === 'refused') {
        root.classList.add('refused');
        await act(root.querySelector('.vault'), 'slam', 600);
      } else if (e.type === 'held') {
        root.classList.add('refused');
        await act(me, 'shake', 450);
      } else if (e.type === 'paid') {
        root.classList.add('paid');
        await pause(500);
        await send('cash');
      } else if (e.type === 'reply') await send('letter');
      if (['paid', 'reply', 'held', 'stalled'].includes(e.type)) glow();
    },
  };
}
