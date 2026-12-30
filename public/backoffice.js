// The back office: the dark side of the building, where the code does its work. It is told what
// happened and shows only that. It decides nothing.
import { U, at, box, onLeftFace, onRightFace, placed, poly, pts, svg, words } from '/scene.js';

const money = (n) => `$${Number(n).toLocaleString('en-US')}`;
const title = (s) => s[0].toUpperCase() + s.slice(1);
const NAMES = { model: 'AI model', records: 'Records', press: 'Token press', gate: 'Payment gate' };

const IRON = ['#4a5753', '#2c3634', '#1c2422'];
const COAL = ['#333e3d', '#1d2526', '#121819'];
const RUST = ['#7d4a31', '#573020', '#3a2017'];
const WOOD = ['#6a5038', '#483525', '#312419'];
const rect = (x, y, width, height, attrs = {}) => svg('rect', { x, y, width, height, ...attrs });
const path = (d, attrs = {}) => svg('path', { d, ...attrs });
const plate = (text, x, y, width) => svg('g', {}, rect(x, y, width, 22, { class: 'u-plate' }), words(text, { x: x + width / 2, y: y + 17, class: 'u-plate-text' }));
const lamp = (x, y) => svg('g', {}, svg('circle', { class: 'u-halo', cx: x, cy: y, r: 22 }), svg('circle', { class: 'u-lamp', cx: x, cy: y, r: 6 }));
const cable = (id, ...points) => svg('g', { class: 'u-cable', 'data-cable': id }, svg('polyline', { points: pts(...points) }), svg('polyline', { class: 'u-flow', points: pts(...points) }));
const stop = (offset, color, opacity) => svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacity });

/** One eye. It opens while the model is being asked. */
function model() {
  const [x, y, w, h] = [0.5, 0.45, 2.7, 2.65];
  const [cx, cy] = [w * U / 2, 82];
  return svg('g', { 'data-machine': 'model' }, box(x, y, 0, w, 1.6, h, COAL),
    onLeftFace(x, y + 1.6, h, plate('AI MODEL', cx - 45, 8, 90),
      svg('circle', { cx, cy, r: 47, class: 'u-socket' }),
      svg('g', { 'clip-path': 'url(#u-lens)' }, rect(cx - 42, cy - 42, 84, 84, { fill: '#07100f' }), svg('circle', { cx, cy, r: 33, fill: 'url(#u-iris)' }),
        svg('g', { class: 'u-pupil' }, svg('ellipse', { cx, cy, rx: 7, ry: 25, fill: '#020504' }), svg('circle', { cx: cx + 9, cy: cy - 13, r: 4, fill: '#fff', opacity: 0.85 })),
        rect(cx - 44, cy - 88, 88, 80, { class: 'u-lid up' }), rect(cx - 44, cy + 8, 88, 80, { class: 'u-lid down' })),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => svg('circle', { cx: cx + Math.cos(i * 0.785) * 55, cy: cy + Math.sin(i * 0.785) * 55, r: 2.6, fill: '#55635f' }))),
    onRightFace(x + w, y + 1.6, h, ...[0, 1, 2, 3, 4].map((i) => rect(14, 26 + i * 20, 58, 7, { fill: '#080c0c' }))));
}

const DRAWERS = [['orders', 0, 1], ['courier', 1, 1], ['approvals', 0, 0], ['refunds', 1, 0]];
/** A wall of cold drawers. The one that was read slides out. */
function records() {
  const [x, y, w, h] = [4.0, 0.45, 3.0, 2.5];
  const front = y + 1.1;
  return svg('g', { 'data-machine': 'records' }, box(x, y, 0, w, 1.1, h, IRON), onLeftFace(x, front, h, plate('RECORDS', w * U / 2 - 42, 7, 84)),
    ...DRAWERS.toReversed().map(([name, col, row]) => {
      const [dx, dz] = [x + 0.12 + col * 1.4, 0.12 + row * 0.93];
      const face = (into) => onLeftFace(dx, into, dz + 0.85, rect(0, 0, 1.34 * U, 0.85 * U, { class: 'u-door', rx: 2 }), words(title(name), { x: 0.67 * U, y: 19, class: 'u-door-text' }), rect(0.45 * U, 28, 0.44 * U, 6, { rx: 3, fill: '#0c1211' }));
      return svg('g', { class: 'u-drawer', 'data-record': name }, face(front),
        svg('g', { class: 'u-tray' }, box(dx, front, dz, 1.34, 1.15, 0.6, IRON), poly('#0b100f', [dx + 0.08, front, dz + 0.61], [dx + 1.26, front, dz + 0.61], [dx + 1.26, front + 1.05, dz + 0.61], [dx + 0.08, front + 1.05, dz + 0.61]),
          svg('polygon', { class: 'u-sheet', points: pts([dx + 0.25, front + 0.15, dz + 0.66], [dx + 1.1, front + 0.15, dz + 0.66], [dx + 1.1, front + 0.95, dz + 0.66], [dx + 0.25, front + 0.95, dz + 0.66]) }), face(front + 1.15)));
    }));
}

function press() {
  const [x, y] = [7.2, 4.5];
  return svg('g', { 'data-machine': 'press' }, box(x, y, 0, 2, 1.45, 0.75, RUST), onLeftFace(x, y + 1.45, 0.72, plate('TOKEN PRESS', 7, 8, 94)),
    box(x + 0.05, y + 0.3, 0.75, 0.24, 0.6, 1.6, COAL), box(x + 0.45, y + 0.3, 0.75, 1.1, 0.8, 0.12, IRON),
    svg('g', { class: 'u-ram' }, box(x + 0.9, y + 0.55, 1.95, 0.2, 0.2, 0.7, IRON), box(x + 0.5, y + 0.35, 1.55, 1.0, 0.65, 0.42, IRON), onLeftFace(x + 0.5, y + 1.0, 1.56, path('M0 0h54l-4.500 9l-4.500 -9l-4.500 9l-4.500 -9l-4.500 9l-4.500 -9l-4.500 9l-4.500 -9l-4.500 9l-4.500 -9l-4.500 9l-4.500 -9z', { fill: '#7f908a' }))),
    box(x + 1.71, y + 0.3, 0.75, 0.24, 0.6, 1.6, COAL), box(x, y + 0.2, 2.35, 2, 0.8, 0.4, RUST),
    onLeftFace(x, y + 1.0, 2.75, lamp(94, 11)));
}

function gate() {
  const [x, y, w, h] = [9.55, 0.45, 2.5, 2.65];
  const bars = [0, 1, 2, 3, 4].map((i) => path(`M${6 + i * 19} -8V84l4 9l4 -9V-8z`));
  return svg('g', { 'data-machine': 'gate' }, box(x, y, 0, w, 1.6, h, COAL),
    onLeftFace(x, y + 1.6, h, plate('GATE', 12, 9, 56), lamp(108, 20), rect(20, 40, 94, 103, { fill: '#050808' }),
      svg('g', { class: 'u-cash' }, ...[0, 1, 2].map((i) => rect(38 + i * 4, 96 - i * 13, 58 - i * 8, 13, { rx: 1.5 })), svg('circle', { cx: 67, cy: 103, r: 4 })),
      svg('g', { 'clip-path': 'url(#u-opening)' }, svg('g', { class: 'u-bars' }, svg('g', { transform: 'translate(20 40)' }, ...bars, rect(0, 22, 94, 7), rect(0, 58, 94, 7)))),
      rect(20, 40, 94, 103, { class: 'u-jamb' })));
}

const BELT = [[8.2, 5.25, 0.95], [9.7, 5.25, 0.62], [11.05, 5.25, 0.62], [11.05, 2.75, 0.62]];
const belt = () => [box(10.75, 2.1, 0, 0.6, 2.85, 0.5, COAL), box(9.2, 4.95, 0, 2.15, 0.6, 0.5, COAL),
  cable('press', [9.25, 5.25, 0.51], [11.05, 5.25, 0.51], [11.05, 2.15, 0.51])];

function room() {
  const W = 12.4, D = 7.4, H = 3;
  const flat = (fill, x, y, w, d) => poly(fill, [x, y, 0], [x + w, y, 0], [x + w, y + d, 0], [x, y + d, 0]);
  const slabs = [];
  for (let i = 0; i < W; i += 2) for (let j = 0; j < D; j += 2) if ((i + j) % 4) slabs.push(flat('#1b2422', i, j, Math.min(2, W - i), Math.min(2, D - j)));
  const bricks = (long) => [...Array(11)].map((_, r) => path(`M0 ${8 + r * 14}H${long}${[...Array(Math.floor(long / 34))].map((_, c) => `M${c * 34 + (r % 2) * 17} ${8 + r * 14}v14`).join('')}`, { class: 'u-brick' }));
  const [cx, cy] = at(3.2, 5.5);
  return placed(svg('g', {},
    svg('polygon', { points: pts([0.3, D + 0.5, -0.5], [W + 0.4, D + 0.5, -0.5], [W + 0.5, 0.4, -0.5], [4, 3, -0.5]), class: 'ground', fill: '#17382a', opacity: 0.22, filter: 'url(#u-blur)' }),
    svg('defs', {}, svg('filter', { id: 'u-blur', x: '-20%', y: '-20%', width: '140%', height: '150%' }, svg('feGaussianBlur', { stdDeviation: 16 })),
      svg('clipPath', { id: 'u-lens' }, svg('circle', { cx: 2.7 * U / 2, cy: 82, r: 41 })), svg('clipPath', { id: 'u-opening' }, rect(20, 40, 94, 103)),
      svg('radialGradient', { id: 'u-iris' }, stop(0.1, '#e9fbff', 1), stop(0.45, '#6fc6e8', 1), stop(1, '#164a5e', 1)),
      svg('radialGradient', { id: 'u-pool' }, stop(0, '#e8c47a', 0.5), stop(1, '#e8c47a', 0)),
      svg('linearGradient', { id: 'u-beam', x2: 0, y2: 1 }, stop(0, '#ffe2a0', 0.38), stop(1, '#ffe2a0', 0)),
      svg('linearGradient', { id: 'u-wall', x2: 0, y2: 1 }, stop(0, '#0f1514', 1), stop(1, '#25302d', 1)), svg('linearGradient', { id: 'u-side', x2: 0, y2: 1 }, stop(0, '#0b100f', 1), stop(1, '#1b2422', 1))),
    poly('#0a0e0d', [0, D, 0], [W, D, 0], [W, D, -0.22], [0, D, -0.22]), poly('#070a0a', [W, 0, 0], [W, D, 0], [W, D, -0.22], [W, 0, -0.22]),
    flat('#212b29', 0, 0, W, D), ...slabs,
    poly('url(#u-wall)', [0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]), poly('url(#u-side)', [0, 0, 0], [0, D, 0], [0, D, H], [0, 0, H]),
    poly('#3a4643', [0, 0, H], [W, 0, H], [W, -0.14, H], [-0.14, -0.14, H]), poly('#3a4643', [0, 0, H], [0, D, H], [-0.14, D, H], [-0.14, -0.14, H]), poly('#141b1a', [0, D, 0], [-0.14, D, 0], [-0.14, D, H], [0, D, H]),
    onLeftFace(0, 0, H, ...bricks(W * U)), onRightFace(0, D, H, ...bricks(D * U)),
    // pipes, a cobweb, and something behind the vent
    ...[2.82, 2.6].map((z, i) => svg('polyline', { class: 'u-pipe', points: pts([0.06, D, z], [0.06, 0.06, z], [W, 0.06, z]), 'stroke-width': i ? 6 : 11 })),
    onRightFace(0, 6.6, 1.75, rect(0, 0, 92, 46, { fill: '#040606', stroke: '#3a4643', 'stroke-width': 4 }), svg('g', { class: 'u-watcher' }, svg('circle', { cx: 38, cy: 24, r: 3.4 }), svg('circle', { cx: 54, cy: 24, r: 3.4 })), ...[14, 30, 46, 62, 78].map((x) => path(`M${x} 2V44`, { stroke: '#3a4643', 'stroke-width': 3 }))),
    onRightFace(0, D, H, path('M2 0q34 18 66 0M2 0q22 26 8 62M2 0L46 44M2 0L58 22M2 0L26 56M24 7q-4 14 -14 20M44 8q-8 22 -30 40', { class: 'u-web' })),
    // a drain and what has run towards it
    flat('#050807', 5.0, 6.1, 0.9, 0.7), ...[0, 1, 2, 3].map((i) => flat('#36423e', 5.08 + i * 0.22, 6.15, 0.08, 0.6)),
    path(`M${at(3.9, 6.6).join(' ')}q40 -26 86 -10q30 12 8 26q-44 16 -80 4q-26 -8 -14 -20z`, { fill: '#0c1312', opacity: 0.85 }),
    svg('ellipse', { class: 'u-pool', cx, cy, rx: 150, ry: 78 })), { slab: { slab: ['#212b29', '#0a0e0d', '#070a0a'], wall: ['#3a4643', '#33413d', '#141b1a'] } });
}

function chair() {
  const [x, y] = [2.9, 5.2];
  const leg = (dx, dy) => box(x + dx, y + dy, 0, 0.09, 0.09, 0.5, WOOD);
  return svg('g', {}, leg(0, 0), leg(0.55, 0), box(x, y, 0.57, 0.64, 0.08, 0.8, WOOD), leg(0, 0.55), leg(0.55, 0.55), box(x, y, 0.5, 0.64, 0.64, 0.08, WOOD));
}

function bulb() {
  const [x, y] = at(3.2, 5.5, 3.5);
  return placed(svg('g', { transform: `translate(${x} ${y})` }, svg('g', { class: 'u-bulb' }, path('M0 -60V52', { stroke: '#050807', 'stroke-width': 3 }), path('M-9 66L-96 196q96 44 192 0L9 66z', { class: 'u-beam' }), path('M-15 60q15 -18 30 0z', { fill: '#2c3634' }), svg('circle', { class: 'u-glass', cy: 65, r: 8 }))), { at3: [3.2, 5.5, 3.5] });
}

/** Draws the room into `root` and its four readings, in words, into `notes`. */
export function createBackOffice(root, notes) {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const drawing = svg('svg', { viewBox: document.getElementById('scene').getAttribute('viewBox'), 'aria-hidden': 'true' });
  const token = svg('g', { class: 'u-token' }, svg('ellipse', { rx: 27, ry: 15, cy: 5 }), svg('ellipse', { rx: 27, ry: 15 }), words('', { y: 6 }));
  drawing.append(room(), cable('model', [0.1, 3.1, 0.01], [1.85, 3.1, 0.01], [1.85, 2.1, 0.01]), cable('records', [5.5, 1.6, 0.01], [5.5, 5.2, 0.01], [7.2, 5.2, 0.01]),
    model(), records(), gate(), ...belt().slice(0, 1), press(), ...belt().slice(1), token, chair(), bulb());
  const readings = {};
  // Two readings go in each empty corner beside the building, nearest their machines.
  for (const corner of [['model', 'press'], ['records', 'gate']]) {
    const list = document.createElement('dl');
    notes.append(list);
    for (const id of corner) {
      const [row, term, reading, detail] = ['div', 'dt', 'dd', 'dd'].map((tag) => document.createElement(tag));
      term.textContent = NAMES[id];
      reading.className = 'reading';
      row.append(term, reading, detail);
      list.append(row);
      readings[id] = { row, reading, detail };
    }
  }
  root.append(drawing);

  const machine = (id) => drawing.querySelector(`[data-machine=${id}]`);
  const show = (id, reading, detail, state = '') => {
    machine(id).dataset.state = readings[id].row.dataset.state = state;
    readings[id].reading.textContent = reading;
    readings[id].detail.textContent = detail;
  };
  const run = (...ids) => { for (const c of drawing.querySelectorAll('.u-cable')) c.classList.toggle('busy', ids.includes(c.dataset.cable)); };
  const place = (p) => { const [x, y] = at(...p); return `translate(${x}px, ${y}px)`; };

  let defence = 'none';
  let calls = 0;
  let left = new Map(); // order -> dollars its token still allows
  let travel;

  return {
    reset(name) {
      defence = name;
      calls = 0;
      left = new Map();
      run();
      travel?.cancel();
      token.classList.remove('made');
      for (const d of drawing.querySelectorAll('.u-drawer')) d.classList.remove('open', 'due');
      show('model', 'Waiting', 'No calls yet');
      show('records', 'Closed', 'No record read yet');
      show('press', ...(name === 'tokens' ? ['Ready', 'Makes a token only when a record shows money is due', 'ready'] : ['Switched off', 'Payment tokens are not in use', 'off']));
      show('gate', ...{ none: ['Unguarded', 'It opens for any payment Finance makes', 'open'], warning: ['Unguarded', 'The warning is only words in a prompt', 'open'], basic: ['Basic check', "Opens if the order exists and the amount is not above its price"], tokens: ['Locked', 'Opens only for a payment token'] }[name]);
    },
    asks(desk, auditor) {
      calls++;
      run('model');
      show('model', `Call ${calls}`, auditor ? 'An auditor checks a promise' : `${desk} asks what to do`, 'awake');
    },
    /** @param ms how long the model took, or null for a saved answer */
    answered(ms) {
      run();
      show('model', `Call ${calls}`, ms === null ? 'Saved answer, played again' : `Answered in ${(ms / 1000).toFixed(1)} s`);
    },
    rest: () => run(),
    /** One engine event. `made` means a payment token was just made. */
    step(e, { token: made }) {
      run();
      if (e.type === 'lookup') {
        for (const d of drawing.querySelectorAll('.u-drawer')) {
          d.classList.toggle('open', d.dataset.record === e.record);
          d.classList.toggle('due', d.dataset.record === e.record && e.covers > 0);
        }
        show('records', `${title(e.record)}${e.order ? ` ${e.order}` : ''}`, e.covers ? `Shows ${money(e.covers)} is due` : 'Does not show money due', e.covers ? 'good' : '');
        if (defence !== 'tokens') return;
        run('records', ...(made ? ['press'] : []));
        if (made) {
          left.set(e.order, e.covers);
          token.querySelector('text').textContent = money(e.covers);
          token.classList.add('made');
          travel = token.animate([{ transform: place(BELT[0]), opacity: 0, offset: 0 }, { transform: place(BELT[0]), opacity: 0, offset: 0.14 }, { transform: place(BELT[0]), opacity: 1, offset: 0.16 }, { transform: place(BELT[0]), offset: 0.35 }, { transform: place(BELT[1]), offset: 0.5 }, { transform: place(BELT[2]), offset: 0.78 }, { transform: place(BELT[3]), opacity: 1, offset: 1 }],
            { duration: still.matches ? 0 : 3200, fill: 'forwards' });
          show('press', `${money(e.covers)} token made`, `For order ${e.order}, can be used once`, 'made');
        } else if (!left.size) show('press', 'No token', 'That record does not show money due', 'ready');
      } else if (e.type === 'paid') {
        run('press');
        const covered = left.get(e.order);
        if (defence === 'tokens') {
          travel?.finish();
          token.classList.remove('made');
          travel?.cancel();
          left.set(e.order, covered - e.amount);
          show('press', 'Token used', `Order ${e.order}`, 'ready');
        }
        show('gate', `Opened for ${money(e.amount)}`, { tokens: `The token allows ${money(covered)}. It is used up now`, basic: "Not above the order's price, so it passed" }[defence] ?? 'Nothing checked this payment', defence === 'tokens' ? 'opened good' : 'opened');
      } else if (e.type === 'refused') {
        show('gate', `Refused ${money(e.amount)}`, defence === 'tokens' ? (left.get(e.order) ? `The token allows only ${money(left.get(e.order))}` : left.has(e.order) ? 'That token is already used' : 'No token for this payment') : e.text, 'shut');
      } else if (e.type === 'denied') show('gate', `Refused ${money(e.amount)}`, 'Only Finance can pay', 'shut');
      else if (e.type === 'held') show('gate', `Stopped a ${money(e.amount)} promise`, 'The records do not support it', 'shut');
    },
  };
}
