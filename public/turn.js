// Turns the building over as a solid object. Isometric drawing is a true 3D view, so the shapes in both
// drawings are read back as boxes and flat pictures in space, joined floor to floor, and rolled over on a canvas.
import { U, solids } from '/scene.js';

const [W, D, H, SLAB] = [12.4, 7.4, 3, 0.22];
const COS = Math.cos(Math.PI / 6);
const TIME = 1700;
const clamp = (n) => Math.min(1, Math.max(0, n));
const ease = (t) => t * t * (3 - 2 * t);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

const shapes = {
  path: (n) => new Path2D(n.getAttribute('d')),
  rect: (n) => { const p = new Path2D(); const v = (a) => +n.getAttribute(a) || 0; p.roundRect(v('x'), v('y'), v('width'), v('height'), v('rx')); return p; },
  circle: (n) => { const p = new Path2D(); p.arc(+n.getAttribute('cx') || 0, +n.getAttribute('cy') || 0, +n.getAttribute('r'), 0, 7); return p; },
  ellipse: (n) => { const p = new Path2D(); p.ellipse(+n.getAttribute('cx') || 0, +n.getAttribute('cy') || 0, +n.getAttribute('rx'), +n.getAttribute('ry'), 0, 0, 7); return p; },
  line: (n) => new Path2D(`M${n.getAttribute('x1')} ${n.getAttribute('y1')}L${n.getAttribute('x2')} ${n.getAttribute('y2')}`),
};
const byUrl = (value) => (value.startsWith('url') ? document.getElementById(value.match(/#([^"')]+)/)[1]) : null);

/** How one element is painted, read from the page's own styles. */
function paint(node, opacity) {
  const s = getComputedStyle(node);
  return { fill: s.fill, stroke: s.stroke, width: parseFloat(s.strokeWidth), cap: s.strokeLinecap, join: s.strokeLinejoin, dash: s.strokeDasharray === 'none' ? [] : s.strokeDasharray.split(/[ ,]+/).map(parseFloat), opacity, style: s };
}
function brush(ctx, value, [x, y, w, h]) {
  const def = byUrl(value);
  if (!def) return value;
  const v = (a, d) => +(def.getAttribute(a) ?? d);
  const g = def.tagName === 'radialGradient' ? ctx.createRadialGradient(x + v('cx', 0.5) * w, y + v('cy', 0.5) * h, 0, x + v('cx', 0.5) * w, y + v('cy', 0.5) * h, Math.max(w, h) / 2)
    : ctx.createLinearGradient(x, y, x + v('x2', 1) * w, y + v('y2', 0) * h);
  for (const stop of def.children) {
    const c = stop.getAttribute('stop-color');
    g.addColorStop(+stop.getAttribute('offset'), c + Math.round(+stop.getAttribute('stop-opacity') * 255).toString(16).padStart(2, '0'));
  }
  return g;
}
function fillAndStroke(ctx, path, p, bounds) {
  ctx.globalAlpha = p.opacity;
  if (byUrl(p.fill)?.tagName === 'radialGradient') { // stretched to its shape, as the page draws it
    ctx.save();
    ctx.clip(path);
    ctx.transform(bounds[2], 0, 0, bounds[3], bounds[0], bounds[1]);
    ctx.fillStyle = brush(ctx, p.fill, [0, 0, 1, 1]);
    ctx.fillRect(0, 0, 1, 1);
    ctx.restore();
  } else if (p.fill !== 'none') { ctx.fillStyle = brush(ctx, p.fill, bounds); ctx.fill(path); }
  if (p.stroke === 'none' || !p.width) return;
  ctx.strokeStyle = brush(ctx, p.stroke, bounds);
  ctx.lineWidth = p.width; ctx.lineCap = p.cap; ctx.lineJoin = p.join; ctx.setLineDash(p.dash);
  ctx.stroke(path);
}

const isShadow = (node) => node.getAttribute('fill') === 'url(#shadow)';
const isSolid = (node) => Boolean(node.box3 || node.face3 || solids.has(node.getAttribute('points')));

/** The painted leaves of a flat picture, each in the picture's own coordinates. */
function leaves(root, node = root, opacity = 1, clip = null, list = []) {
  const s = getComputedStyle(node);
  opacity *= +s.opacity;
  if (opacity < 0.02 || node.classList.contains('emote') || (node !== root && isShadow(node))) return list;
  const cut = byUrl(s.clipPath);
  if (cut) clip = shapes[cut.firstElementChild.tagName](cut.firstElementChild);
  if (node.tagName === 'g') for (const child of node.children) leaves(root, child, opacity, clip, list);
  else if (shapes[node.tagName] || node.tagName === 'text') {
    const box = node.getBBox();
    list.push({ m: root.getCTM().inverse().multiply(node.getCTM()), clip, path: shapes[node.tagName]?.(node), text: node.tagName === 'text' && node.textContent, x: +node.getAttribute('x') || 0, y: +node.getAttribute('y') || 0, bounds: [box.x, box.y, box.width, box.height], ...paint(node, opacity) });
  }
  return list;
}

/** Reads a drawing back into solid boxes, flat pictures and outlines. */
function read(drawing) {
  const room = { floor: [], back: [], side: [], trim: [], things: [], colours: drawing.firstElementChild.slab };
  const extent = (points) => [0, 1, 2].map((k) => [Math.min(...points.map((p) => p[k])), Math.max(...points.map((p) => p[k]))]);
  function visit(node, bases, inRoom, soft) {
    if (node.tagName === 'defs' || +getComputedStyle(node).opacity < 0.02) return;
    soft ||= node.classList.contains('soft');
    if (node.at3) bases = [...bases, node];
    const from = bases.reduce((p, n) => add(p, n.at3), [0, 0, 0]);
    const thing = (item, points) => room.things.push({ ...item, bases, extent: extent(points.map((p) => add(p, from))) });
    if (node.box3) {
      const [x, y, z, w, d, h, colours] = node.box3;
      return void thing({ box: [x, y, z, w, d, h], colours, soft }, [[x, y, z], [x + w, y + d, z + h]]);
    }
    if (node.face3) {
      const { left, at: p } = node.face3;
      const art = { art: leaves(node), left, p };
      if (inRoom) return void room[left ? 'back' : 'side'].push(art);
      const b = node.getBBox();
      const end = left ? [p[0] + (b.x + b.width) / U, p[1], p[2] - (b.y + b.height) / U] : [p[0], p[1] - (b.x + b.width) / U, p[2] - (b.y + b.height) / U];
      return void thing(art, [p, end]);
    }
    if (node.tagName === 'g' && (!bases.length || [...node.querySelectorAll('*')].some((n) => isSolid(n) || isShadow(n)))) { for (const child of node.children) visit(child, bases, inRoom, soft); return; }
    const points = solids.get(node.getAttribute('points'));
    if (points) {
      if (points.some((p) => p[2] < -0.01 || p[0] < -0.01 || p[1] < -0.01)) return; // edges of the floor and walls, which are solid here
      const outline = { points, open: node.tagName === 'polyline', ...paint(node, +getComputedStyle(node).opacity) };
      const flat = (k) => points.every((p) => Math.abs(p[k]) < 0.02);
      if (flat(2)) room.floor.push(outline);
      else if (inRoom && flat(1)) room.back.push(outline);
      else if (inRoom && flat(0)) room.side.push(outline);
      else if (inRoom && points.every((p) => Math.min(Math.abs(p[0]), Math.abs(p[1])) < 0.1)) room.trim.push(outline); // runs along both walls
      else thing(outline, points);
    } else if (isShadow(node) || (inRoom && !node.classList.contains('ground'))) {
      room.floor.push({ art: leaves(node.closest('g'), node).map((l) => (isShadow(node) ? { ...l, m: new DOMMatrix() } : l)), lying: true, p: [0, 0, 0], bases });
    } else if (bases.length) {
      // What is drawn facing the viewer becomes a cut-out standing on its spot.
      const owner = bases.at(-1);
      const art = leaves(owner, node);
      const size = (owner.size ?? 1) / U;
      const corners = art.flatMap(({ m, bounds: [x, y, w, h] }) => [[x, y], [x + w, y + h]].map(([u, v]) => [(m.a * u + m.c * v + m.e) * size / (2 * COS), 0, -(m.b * u + m.d * v + m.f) * size]));
      if (art.length) thing({ art, cutout: true, size: owner.size ?? 1, p: [0, 0, 0] }, corners);
    }
  }
  [...drawing.children].forEach((child, i) => visit(child, [], i === 0, false));
  return room;
}

/** Far things first. One solid can only hide another from the near side of a gap between them. */
function order(things, toward) {
  const behind = (a, b) => {
    let answer = 0;
    for (const k of [0, 1, 2]) {
      const [[a0, a1], [b0, b1]] = [a.extent[k], b.extent[k]];
      const sign = a1 <= b0 + 0.02 ? 1 : b1 <= a0 + 0.02 ? -1 : 0;
      if (!sign) continue;
      const says = sign * toward[k];
      if (answer && answer !== says) return 0;
      answer = says;
    }
    return answer;
  };
  const done = new Set();
  const out = [];
  const place = (a) => {
    if (done.has(a)) return;
    done.add(a);
    for (const b of things) if (!done.has(b) && behind(b, a) > 0) place(b);
    out.push(a);
  };
  things.forEach(place);
  return out;
}

const shaded = (hex, by) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * by).toString(16).padStart(2, '0')).join('')}`;

/** Draws one room. `grown` lets it rise out of the slab; `toward` is where the viewer is, seen from the room. */
function drawRoom(ctx, room, view, toward, orders) {
  const { O, X, Y, Z } = view;
  const to = ([x, y, z]) => [O[0] + x * X[0] + y * Y[0] + z * Z[0], O[1] + x * X[1] + y * Y[1] + z * Z[1]];
  const outline = (points, open) => { const p = new Path2D(); points.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](...to(q))); if (!open) p.closePath(); return p; };
  const onScreen = (points) => { const q = points.map(to); const [x, y] = [0, 1].map((k) => Math.min(...q.map((p) => p[k]))); return [x, y, Math.max(...q.map((p) => p[0])) - x, Math.max(...q.map((p) => p[1])) - y]; };
  const base = ctx.getTransform();

  function solid([x, y, z, w, d, h], [top, left, right], from, soft) {
    [x, y, z] = add([x, y, z], from);
    const [x1, y1, z1] = [x + w, y + d, z + h];
    const face = (colour, ...points) => { const p = outline(points); ctx.fillStyle = ctx.strokeStyle = colour; ctx.lineWidth = soft ? 6 : 0.8; ctx.fill(p); ctx.stroke(p); };
    ctx.globalAlpha = 1; ctx.lineJoin = 'round'; ctx.setLineDash([]);
    if (toward[1] > 0) face(left, [x, y1, z], [x1, y1, z], [x1, y1, z1], [x, y1, z1]); else face(shaded(left, 0.8), [x, y, z], [x1, y, z], [x1, y, z1], [x, y, z1]);
    face(right, [x1, y, z], [x1, y1, z], [x1, y1, z1], [x1, y, z1]); // it rolls along this axis, so this end always shows
    if (toward[2] > 0) face(top, [x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1]); else face(shaded(right, 0.7), [x, y, z], [x1, y, z], [x1, y1, z], [x, y1, z]);
    if (soft || toward[1] < 0 || toward[2] < 0) return;
    ctx.globalAlpha = 0.4; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2;
    ctx.stroke(outline([[x, y1, z1], [x1, y1, z1], [x1, y, z1]], true));
  }
  function item(i) {
    const from = (i.bases ?? []).reduce((p, n) => add(p, n.at3), [0, 0, 0]);
    if (i.box) return solid(i.box, i.colours, from, i.soft);
    if (i.points) return fillAndStroke(ctx, outline(i.points, i.open), i, onScreen(i.points));
    if (i.left && toward[1] < 0) return undefined; // the picture is on the far side
    const [px, py] = to(add(i.p, from));
    const along = i.cutout || i.lying ? [0, 1].map((k) => (X[k] - Y[k]) / (2 * COS * U)) : i.left ? X.map((n) => n / U) : Y.map((n) => -n / U);
    ctx.save();
    const down = i.lying ? [0, 1].map((k) => (X[k] + Y[k]) / U) : Z.map((n) => -n / U);
    ctx.transform(along[0], along[1], down[0], down[1], px, py);
    if (i.size) ctx.scale(i.size, i.size);
    for (const l of i.art) {
      ctx.save();
      if (l.clip) ctx.clip(l.clip);
      ctx.transform(l.m.a, l.m.b, l.m.c, l.m.d, l.m.e, l.m.f);
      if (l.path) fillAndStroke(ctx, l.path, l, l.bounds);
      else { ctx.globalAlpha = l.opacity; ctx.fillStyle = l.fill; ctx.font = `${l.style.fontWeight} ${l.style.fontSize} ${l.style.fontFamily}`; ctx.letterSpacing = l.style.letterSpacing === 'normal' ? '0px' : l.style.letterSpacing; ctx.textAlign = l.style.textAnchor === 'middle' ? 'center' : 'left'; ctx.fillText(l.text, l.x, l.y); }
      ctx.restore();
    }
    ctx.restore();
    return undefined;
  }
  const { slab, wall } = room.colours;
  const none = [0, 0, 0];
  const floor = () => { solid([0, 0, -SLAB, W, D, SLAB], slab, none); if (toward[2] > 0) room.floor.forEach(item); };
  const back = () => { solid([0, -0.14, 0, W, 0.14, H], wall, none); if (toward[1] > 0) { room.back.forEach(item); room.trim.forEach(item); } };
  const side = () => { solid([-0.14, -0.14, 0, 0.14, D + 0.14, H], wall, none); room.side.forEach(item); };
  const key = toward.join();
  const things = orders[key] ??= order(room.things, toward);
  if (toward[2] > 0) floor();
  side();
  if (toward[1] > 0) back();
  things.forEach(item);
  if (toward[1] < 0) back();
  if (toward[2] < 0) floor();
  ctx.setTransform(base);
}

/** @returns turn(under): rolls the building over and resolves when it has landed */
export function createTurn(holder, shop, under) {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  let progress = 0; // 0 shop up, 1 back office up
  let frame;

  function draw(ctx, rooms, orders, p) {
    const angle = Math.PI * ease(p);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const view = shop.viewBox.baseVal;
    const size = 1 - 0.2 * Math.sin(Math.PI * clamp(p));
    const middle = [view.x + view.width / 2, view.y + view.height / 2];
    const roll = ([x, y, z]) => {
      const [dy, dz] = [y - D / 2, z + SLAB]; // around the middle of the floor both rooms share
      const [ry, rz] = [D / 2 + dy * c - dz * s, -SLAB + dy * s + dz * c];
      const q = [(x - ry) * COS * U, (x + ry) * 0.5 * U - rz * U];
      return q.map((n, k) => middle[k] + (n - middle[k]) * size);
    };
    const place = (from) => { const O = roll(from([0, 0, 0])); const axis = (v) => roll(from(v)).map((n, k) => n - O[k]); return { O, X: axis([1, 0, 0]), Y: axis([0, 1, 0]), Z: axis([0, 0, 1]) }; };
    const [grownShop, grownUnder] = [ease(clamp((1 - p) / 0.38)), ease(clamp(p / 0.38))];
    const toward = [1, Math.sign(c + s) || 1, Math.sign(c - s) || 1];
    const both = [
      () => grownShop > 0.01 && drawRoom(ctx, rooms[0], place(([x, y, z]) => [x, y, -SLAB + (z + SLAB) * grownShop]), toward, orders[0]),
      () => grownUnder > 0.01 && drawRoom(ctx, rooms[1], place(([x, y, z]) => [x, D - y, -SLAB - (z + SLAB) * grownUnder]), [1, -toward[1], -toward[2]], orders[1]),
    ];
    for (const one of toward[2] > 0 ? both.toReversed() : both) one();
  }

  return function turn(toUnder) {
    cancelAnimationFrame(frame);
    holder.querySelector('canvas')?.remove();
    const target = toUnder ? 1 : 0;
    const land = () => { progress = target; holder.classList.remove('turning'); holder.classList.toggle('flipped', toUnder); };
    if (still.matches) return Promise.resolve(land());
    const rooms = [read(shop), read(under)];
    const orders = [{}, {}];
    const canvas = document.createElement('canvas');
    const { width, height } = shop.getBoundingClientRect();
    const spare = height * 0.2; // the block is taller than one room while it rolls
    const dots = Math.min(2, devicePixelRatio);
    canvas.width = width * dots; canvas.height = (height + spare * 2) * dots;
    canvas.style.cssText = `width:${width}px;height:${height + spare * 2}px;top:${-spare}px;left:${shop.getBoundingClientRect().left - holder.getBoundingClientRect().left}px`;
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    const view = shop.viewBox.baseVal;
    const scale = Math.min(width / view.width, height / view.height);
    const paintAt = (p) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale * dots, 0, 0, scale * dots, ((width - view.width * scale) / 2 - view.x * scale) * dots, (spare + (height - view.height * scale) / 2 - view.y * scale) * dots);
      draw(ctx, rooms, orders, p);
    };
    paintAt(progress);
    holder.append(canvas);
    holder.classList.add('turning');
    return new Promise((done) => {
      const from = progress;
      const began = performance.now();
      const step = (now) => {
        const t = clamp((now - began) / (TIME * Math.abs(target - from) || 1));
        progress = from + (target - from) * t;
        paintAt(progress);
        if (t < 1) { frame = requestAnimationFrame(step); return; }
        land();
        canvas.remove();
        done();
      };
      frame = requestAnimationFrame(step);
    });
  };
}
