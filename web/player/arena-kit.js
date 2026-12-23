// Biofilm Brawl: what the big screen and the phone share. How to hear the server's clock, how to move
// other blobs smoothly between the pictures the server sends, and how everything is drawn.
// All drawing is in board units; the caller sets the scale. `px` is how many board units one screen pixel covers.
import { W, H, HZ, SNAP, brushLead, brushSpan } from './arena-rules.js';

export const STEP = 1000 / HZ; // milliseconds in one server step
const TAU2 = 6.2832;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ------------------------------------------------------------ the server's clock
// Each picture carries the server's step number. The fastest arrivals show how far behind this screen
// hears the server. Everything but your own blob is drawn a little in the past (about 100 ms), so there
// is always a newer picture to move toward. On a jumpy link the gap widens by itself.
export class Clock {
  constructor() { this.base = null; this.jit = 0; this.delay = 100; this.lastNow = 0; }
  heard(tick, now) {
    const s = now - tick * STEP;
    if (this.base === null || s < this.base) this.base = s; else this.base += 0.15; // creep, so a link that slows for good is followed
    this.jit = Math.max(s - this.base, this.jit - 0.5);
  }
  tick(now) { // the step to draw now
    if (this.base === null) return -1;
    const want = clamp(72 + this.jit * 1.15, 100, 260), dt = Math.min(100, now - this.lastNow); this.lastNow = now;
    this.delay += clamp(want - this.delay, -dt * 0.02, dt * 0.15);
    return (now - this.base - this.delay) / STEP;
  }
  head(now) { return this.base === null ? -1 : (now - this.base) / STEP; } // the newest step heard so far
}

// ------------------------------------------------------------ other blobs, moved smoothly
export class World {
  constructor() { this.ents = new Map(); this.seen = 0; }
  feed(tick, list) { // list: id, x, y, radius, shield for each blob in this picture
    const seen = ++this.seen;
    for (let k = 0; k < list.length; k += 5) {
      let e = this.ents.get(list[k]);
      if (!e) { e = { id: list[k], s: [], mark: 0, gone: -1, x: 0, y: 0, r: 0, f: 0, vis: false }; this.ents.set(e.id, e); }
      const s = e.s;
      if (s.length && tick - s[s.length - 1][0] > 3 * SNAP) { s.length = 0; e.vis = false; } // it was away: do not slide it across the gap
      s.push([tick, list[k + 1], list[k + 2], list[k + 3], list[k + 4]]);
      if (s.length > 8) s.shift();
      e.mark = seen; e.gone = -1;
    }
    for (const e of this.ents.values()) if (e.mark !== seen && e.gone < 0) e.gone = tick;
  }
  pose(tick, out) { // place every blob for the step being drawn; fills `out` with the ones on show
    out.length = 0;
    for (const e of this.ents.values()) {
      const s = e.s, n = s.length;
      if (!n) { this.ents.delete(e.id); continue; }
      if (tick < s[0][0]) { e.vis = false; continue; }
      const last = s[n - 1];
      let x, y, r, f;
      if (tick >= last[0]) {
        if (e.gone >= 0) { this.ents.delete(e.id); continue; }
        const p = n > 1 ? s[n - 2] : last, span = last[0] - p[0], k = span > 0 ? Math.min(3, tick - last[0]) / span : 0; // run on a little if the next picture is late
        x = last[1] + (last[1] - p[1]) * k; y = last[2] + (last[2] - p[2]) * k; r = last[3]; f = last[4];
      } else {
        let i = n - 2; while (i > 0 && s[i][0] > tick) i--;
        const a = s[i], b = s[i + 1], k = (tick - a[0]) / (b[0] - a[0]);
        x = a[1] + (b[1] - a[1]) * k; y = a[2] + (b[2] - a[2]) * k; r = a[3] + (b[3] - a[3]) * k; f = a[4];
      }
      e.x = x; e.y = y; e.r = e.vis ? e.r + (r - e.r) * 0.3 : r; e.f = f; e.vis = true;
      out.push(e);
    }
    return out;
  }
}

// ------------------------------------------------------------ food
export const FOOD_CAP = 400;
export class Food {
  constructor() { this.x = new Int16Array(FOOD_CAP); this.y = new Int16Array(FOOD_CAP); this.k = new Uint8Array(FOOD_CAP); }
  set(list) { this.k.fill(0); this.delta(list); }
  delta(d) { for (let i = 0; i < d.length; i += 4) { const s = d[i]; if (s >= 0 && s < FOOD_CAP) { this.x[s] = d[i + 1]; this.y[s] = d[i + 2]; this.k[s] = d[i + 3]; } } }
}

// ------------------------------------------------------------ colours
// Eighteen tints that sit with the deck: its orange, black and grays, and a few quiet others.
export const TINTS = ['#FF8C28', '#3A3D42', '#FFC857', '#9AA0A6', '#E4572E', '#6C8EAD', '#F2A65A', '#7A9E7E', '#B5651D',
  '#C97B84', '#5F6B73', '#E9C46A', '#8E6C8A', '#F57518', '#4E8D8A', '#D4D7DB', '#A44A3F', '#B8B08D'];
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const mix = (c, to, k) => c.map((v, i) => Math.round(v + (to[i] - v) * k));
const css = (c, a = 1) => (a >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`);
const SHADES = TINTS.map((hex) => {
  const c = rgb(hex), lum = (c[0] * 299 + c[1] * 587 + c[2] * 114) / 255000;
  return { fill: hex, edge: css(mix(c, [0, 0, 0], lum < 0.35 ? 0.55 : 0.5)), sheen: css(mix(c, [255, 255, 255], 0.75), 0.42), dot: lum < 0.35 ? css(mix(c, [255, 255, 255], 0.5), 0.5) : css(mix(c, [0, 0, 0], 0.45), 0.42) };
});
export const tint = (i) => SHADES[((i % SHADES.length) + SHADES.length) % SHADES.length];

// ------------------------------------------------------------ a blob of plaque
const PX = new Float32Array(48), PY = new Float32Array(48);
function blobPath(ctx, x, y, r, seed, t, n) {
  const p1 = seed * 1.7, p2 = seed * 2.9 + 1, p3 = seed * 4.1 + 2, p4 = seed * 0.9 + 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU2;
    const k = 0.95 + 0.055 * Math.sin(2 * a + p4 + t * 0.9) + 0.05 * Math.sin(3 * a + p1 - t * 1.3) + 0.035 * Math.sin(5 * a + p2 + t * 1.9) + 0.085 * Math.abs(Math.sin(3.5 * a + p3 + t * 0.6));
    PX[i] = x + Math.cos(a) * r * k; PY[i] = y + Math.sin(a) * r * k;
  }
  ctx.beginPath();
  ctx.moveTo((PX[n - 1] + PX[0]) / 2, (PY[n - 1] + PY[0]) / 2);
  for (let i = 0; i < n; i++) { const j = i + 1 === n ? 0 : i + 1; ctx.quadraticCurveTo(PX[i], PY[i], (PX[i] + PX[j]) / 2, (PY[i] + PY[j]) / 2); }
  ctx.closePath();
}
const frac = (v) => v - Math.floor(v);
// A soft, lumpy colony that wobbles. `id` picks its shape and its markings, `tn` its tint.
export function drawBlob(ctx, x, y, r, id, t, tn, px, shield = false) {
  const c = tint(tn), seed = id * 1.37, on = r / px; // on: its radius in screen pixels
  const n = clamp(Math.round(14 + on / 4), 16, 40);
  if (on > 9) { blobPath(ctx, x + r * 0.04, y + r * 0.1, r * 1.02, seed, t, n); ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.fill(); }
  blobPath(ctx, x, y, r, seed, t, n);
  ctx.fillStyle = c.fill; ctx.fill();
  ctx.lineWidth = Math.max(1.5 * px, r * 0.07); ctx.strokeStyle = c.edge; ctx.lineJoin = 'round'; ctx.stroke();
  if (on > 7) {
    // the cocci inside: loose, in a chain, or in pairs
    const kind = Math.floor((id - 1) / TINTS.length) % 3, wob = Math.sin(t * 1.6 + seed) * 0.03;
    ctx.fillStyle = c.dot; ctx.beginPath();
    if (kind === 0) {
      for (let j = 0; j < 7; j++) {
        const a = seed + j * 2.4 + wob * 3, d = r * (0.22 + 0.5 * frac(j * 0.618 + seed * 0.37)), q = r * (0.07 + 0.055 * frac(j * 0.33 + seed));
        const dx = x + Math.cos(a) * d, dy = y + Math.sin(a) * d; ctx.moveTo(dx + q, dy); ctx.arc(dx, dy, q, 0, TAU2);
      }
    } else if (kind === 1) {
      for (let j = 0; j < 6; j++) {
        const a = seed + j * 0.46 + wob * 2, d = r * (0.5 + 0.06 * Math.sin(j * 1.9 + seed)), q = r * 0.095;
        const dx = x + Math.cos(a) * d, dy = y + Math.sin(a) * d; ctx.moveTo(dx + q, dy); ctx.arc(dx, dy, q, 0, TAU2);
      }
    } else {
      for (let j = 0; j < 4; j++) {
        const a = seed + j * 1.7 + wob * 3, d = r * (0.3 + 0.3 * frac(j * 0.618 + seed * 0.21)), q = r * 0.085, b = a + 1.1;
        const dx = x + Math.cos(a) * d, dy = y + Math.sin(a) * d, ex = dx + Math.cos(b) * q * 1.7, ey = dy + Math.sin(b) * q * 1.7;
        ctx.moveTo(dx + q, dy); ctx.arc(dx, dy, q, 0, TAU2); ctx.moveTo(ex + q, ey); ctx.arc(ex, ey, q, 0, TAU2);
      }
    }
    ctx.fill();
    ctx.fillStyle = c.sheen; ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.36, r * 0.3, r * 0.16, -0.62, 0, TAU2); ctx.fill();
  }
  if (shield) { // just back: nothing can touch it for a moment
    const d = r * 0.26;
    ctx.setLineDash([d, d * 0.8]); ctx.lineDashOffset = -t * r * 0.9; ctx.lineWidth = Math.max(1.5 * px, r * 0.06); ctx.strokeStyle = 'rgba(40,40,40,.6)';
    ctx.beginPath(); ctx.arc(x, y, r * 1.24, 0, TAU2); ctx.stroke(); ctx.setLineDash([]);
  }
}

// A name, black with a white rim so it reads over anything.
export function drawName(ctx, text, x, y, size) {
  ctx.font = `800 ${size}px Outfit, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.26; ctx.strokeStyle = 'rgba(255,255,255,.94)'; ctx.strokeText(text, x, y);
  ctx.fillStyle = '#111'; ctx.fillText(text, x, y);
}
const widths = new Map();
export function nameWidth(ctx, text) { // width at a size of 1
  let w = widths.get(text);
  if (w === undefined) { ctx.font = '800 100px Outfit, system-ui, sans-serif'; w = ctx.measureText(text).width / 100; if (document.fonts.check('800 100px Outfit')) widths.set(text, w); }
  return w;
}
// True if blob i of a list sorted small to big sits under a bigger one, so its name should not be drawn.
export function covered(list, i) {
  const e = list[i];
  for (let j = i + 1; j < list.length; j++) { const b = list[j], dx = b.x - e.x, dy = b.y - e.y, reach = b.r - e.r * 0.4; if (reach > 0 && dx * dx + dy * dy < reach * reach) return true; }
  return false;
}
export function drawCrown(ctx, x, y, s) { // marks the biggest blob
  ctx.beginPath();
  ctx.moveTo(x - s, y + s * 0.55); ctx.lineTo(x - s, y - s * 0.45); ctx.lineTo(x - s * 0.45, y); ctx.lineTo(x, y - s * 0.7); ctx.lineTo(x + s * 0.45, y); ctx.lineTo(x + s, y - s * 0.45); ctx.lineTo(x + s, y + s * 0.55);
  ctx.closePath(); ctx.fillStyle = '#FF8C28'; ctx.fill(); ctx.lineWidth = s * 0.2; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1b1b1b'; ctx.stroke();
}

// A raised hand: an arm up from the blob, a white glove that waves, and the hand's place in the line.
// The first hand up gets an orange number and a ring that beats, so the presenter can see who was first.
export function drawHand(ctx, x, y, r, id, t, tn, px, order, least = 15) { // least: the glove's smallest size, in screen pixels
  const c = tint(tn), s = Math.max(r * 0.5, least * px), o = Math.max(1.6 * px, s * 0.1); // s: the glove's size; o: the outline
  const ang = -1.12 + Math.sin(t * 7 + id) * 0.24, ax = x + r * 0.5, ay = y - r * 0.6, len = s * 1.35;
  const hx = ax + Math.cos(ang) * len, hy = ay + Math.sin(ang) * len;
  if (order === 1) {
    const k = (t * 1.4) % 1;
    ctx.lineWidth = Math.max(least / 5 * px, r * 0.09); ctx.strokeStyle = `rgba(245,117,24,${0.9 * (1 - k)})`;
    ctx.beginPath(); ctx.arc(x, y, r * (1.2 + 0.5 * k) + 6 * px * k, 0, TAU2); ctx.stroke();
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(hx, hy);
  ctx.lineWidth = s * 0.5 + 2 * o; ctx.strokeStyle = c.edge; ctx.stroke();
  ctx.lineWidth = s * 0.5; ctx.strokeStyle = c.fill; ctx.stroke();
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang + Math.PI / 2);
  const glove = (grow, col) => { // the palm, four fingers and a thumb, drawn fat and dark first, then white on top
    ctx.fillStyle = ctx.strokeStyle = col;
    ctx.beginPath(); ctx.ellipse(0, -s * 0.12, s * 0.4 + grow, s * 0.42 + grow, 0, 0, TAU2); ctx.fill();
    ctx.lineWidth = s * 0.2 + 2 * grow; ctx.beginPath();
    for (let i = 0; i < 4; i++) { const fx = s * (-0.27 + 0.18 * i), fl = s * (0.78 + 0.1 * Math.sin(i * 1.3 + 0.5)); ctx.moveTo(fx, -s * 0.3); ctx.lineTo(fx * 1.25, -fl); }
    ctx.moveTo(-s * 0.3, -s * 0.05); ctx.lineTo(-s * 0.62, -s * 0.32);
    ctx.stroke();
  };
  glove(o, '#1b1b1b'); glove(0, '#fff');
  ctx.restore();
  if (order > 0) {
    const br = Math.max(s * 0.36, 9 * px), bx = hx + s * 0.62, by = hy - s * 0.2, first = order === 1;
    ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU2); ctx.fillStyle = first ? '#F57518' : '#fff'; ctx.fill();
    ctx.lineWidth = Math.max(1.4 * px, br * 0.16); ctx.strokeStyle = '#1b1b1b'; ctx.stroke();
    ctx.font = `${br * 1.25}px Bungee, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = first ? '#fff' : '#111';
    ctx.fillText(String(order), bx, by + br * 0.08);
  }
  ctx.lineCap = 'butt';
}

// ------------------------------------------------------------ the tooth surface
export function drawGround(ctx, x0, y0, x1, y1, px) {
  ctx.fillStyle = '#FBF7EF'; ctx.fillRect(0, 0, W, H);
  // a faint grid of pits, so you can see yourself move
  const gap = 100, s = Math.max(4, 2.2 * px);
  ctx.fillStyle = 'rgba(90,60,20,.13)'; ctx.beginPath();
  for (let x = Math.max(gap, Math.ceil(x0 / gap) * gap); x < Math.min(W, x1); x += gap) for (let y = Math.max(gap, Math.ceil(y0 / gap) * gap); y < Math.min(H, y1); y += gap) ctx.rect(x - s / 2, y - s / 2, s, s);
  ctx.fill();
}

// ------------------------------------------------------------ sugar, candy and plaque bits
export function drawFood(ctx, F, x0, y0, x1, y1, t, px, b = null, tick = 0) { // with a brush out, crumbs it has wiped are left out without waiting for the server to say so
  const fx = F.x, fy = F.y, fk = F.k;
  if (b && (brushLead(b, tick) <= 0 || brushLead(b, tick) - b[8] > brushSpan(b) + 400)) b = null;
  let candy = 0, bits = 0;
  ctx.beginPath(); // sugar crystals: all in one path
  for (let i = 0; i < FOOD_CAP; i++) {
    const k = fk[i]; if (!k) continue;
    const x = fx[i], y = fy[i]; if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    if (b && wiped(b, tick, x, y)) continue;
    if (k === 2) { candy++; continue; } if (k === 3) { bits++; continue; }
    const a = i * 0.9, c = Math.cos(a) * 10, s = Math.sin(a) * 10;
    ctx.moveTo(x + c, y + s); ctx.lineTo(x - s, y + c); ctx.lineTo(x - c, y - s); ctx.lineTo(x + s, y - c); ctx.closePath();
  }
  ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.3 * px, 2.4); ctx.strokeStyle = '#2b2b2b'; ctx.stroke();
  if (bits) {
    ctx.beginPath();
    for (let i = 0; i < FOOD_CAP; i++) { if (fk[i] !== 3) continue; const x = fx[i], y = fy[i]; if (x < x0 || x > x1 || y < y0 || y > y1) continue; if (b && wiped(b, tick, x, y)) continue; ctx.moveTo(x + 7, y); ctx.arc(x, y, 7, 0, TAU2); }
    ctx.fillStyle = '#E9DCB4'; ctx.fill(); ctx.lineWidth = Math.max(1.2 * px, 2); ctx.strokeStyle = '#6f6243'; ctx.stroke();
  }
  if (candy) {
    ctx.lineWidth = Math.max(1.3 * px, 2.6); ctx.strokeStyle = '#7a3d0c';
    for (let i = 0; i < FOOD_CAP; i++) {
      if (fk[i] !== 2) continue; const x = fx[i], y = fy[i]; if (x < x0 - 30 || x > x1 + 30 || y < y0 - 30 || y > y1 + 30) continue;
      if (b && wiped(b, tick, x, y)) continue;
      const k = 1 + 0.07 * Math.sin(t * 3.2 + i);
      ctx.save(); ctx.translate(x, y); ctx.rotate(i * 1.3 + Math.sin(t * 1.5 + i) * 0.18); ctx.scale(k, k);
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-28, -12); ctx.lineTo(-24, 0); ctx.lineTo(-28, 12); ctx.closePath();
      ctx.moveTo(13, 0); ctx.lineTo(28, -12); ctx.lineTo(24, 0); ctx.lineTo(28, 12); ctx.closePath();
      ctx.fillStyle = '#FFC48A'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 16, 12.5, 0, 0, TAU2); ctx.fillStyle = '#FF8C28'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-4, -4, 7, 3.6, -0.5, 0, TAU2); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill();
      ctx.restore();
    }
  }
}

// ------------------------------------------------------------ the toothbrush
// After this, +x runs along the sweep from the edge the brush enters by, and y runs across the lane.
function brushFrame(ctx, b) {
  const axis = b[1], c = b[2], dir = b[4];
  if (axis === 0) { if (dir > 0) ctx.transform(1, 0, 0, 1, 0, c); else ctx.transform(-1, 0, 0, 1, W, c); }
  else if (dir > 0) ctx.transform(0, 1, 1, 0, c, 0); else ctx.transform(0, -1, 1, 0, c, H);
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// The brush stands up off the tooth. A point z above the surface is drawn that much up the screen (times LIFT),
// whichever way the brush runs, and throws its shadow down and to the right. These turn a direction on the
// board into the brush's own frame.
const LIFT = 0.55, UPV = { u: 0, v: 0 }, SHV = { u: 0, v: 0 };
function boardVec(b, ox, oy, out) {
  if (b[1] === 0) { out.u = b[4] > 0 ? ox : -ox; out.v = oy; } else { out.u = b[4] > 0 ? oy : -oy; out.v = ox; }
  return out;
}
const BRISTLE = 104, PLATE = 40;  // how long the bristles are, and how thick the head is
// The neck and handle, from the head back: [how far behind the head, half its width, how high its middle rides].
// The first two are in head half-widths. The handle climbs away from the tooth, so its shadow parts from it.
const HANDLE = [[-0.5, 0.3, 0], [0.3, 0.26, 2], [1.4, 0.115, 20], [2.3, 0.1, 36], [3.9, 0.15, 62], [6.3, 0.185, 98], [8.6, 0.17, 130], [10.2, 0.12, 152], [10.75, 0.055, 160]];
export const brushTail = (b) => 10.9 * (b[3] - 8); // how far the handle trails behind the head
export const brushGone = (b) => b[6] + Math.ceil((brushSpan(b) + b[8] + brushTail(b) + 500) / b[7]); // the step by which all of it has left the board
// True if the brush has already wiped this spot. The screens use it so a crumb never shows behind the head.
export function wiped(b, tick, x, y) {
  const v = (b[1] === 0 ? y : x) - b[2]; if (v > b[3] || v < -b[3]) return false;
  let u = b[1] === 0 ? x : y; if (b[4] < 0) u = brushSpan(b) - u;
  return u <= brushLead(b, tick);
}
function star(ctx, x, y, r) { // a four-point glint
  const q = r * 0.22;
  ctx.moveTo(x, y - r); ctx.lineTo(x + q, y - q); ctx.lineTo(x + r, y); ctx.lineTo(x + q, y + q); ctx.lineTo(x, y + r); ctx.lineTo(x - q, y + q); ctx.lineTo(x - r, y); ctx.lineTo(x - q, y - q); ctx.closePath();
}
// The marked lane: it shows from the first warning until the brush has gone by. Behind the head the tooth is left
// wiped clean: a pale streak with bristle marks and glints, which fades as the head moves on.
const SHINE = 1300;
export function drawLane(ctx, b, tick, t) {
  if (!b || tick < b[5]) return;
  const L = brushSpan(b), hw = b[3], len = b[8], lead = brushLead(b, tick);
  if (lead - len - SHINE > L) return;
  const warn = tick < b[6], rear = Math.max(0, lead - len * 0.4);
  ctx.save(); brushFrame(ctx, b);
  ctx.beginPath(); ctx.rect(0, -hw, L, 2 * hw); ctx.clip();
  if (rear < L) { // the part it has yet to reach
    ctx.globalAlpha = Math.min(1, (tick - b[5]) / 6);
    ctx.fillStyle = warn ? `rgba(255,140,40,${(0.15 + 0.07 * Math.sin(t * 9)).toFixed(3)})` : 'rgba(255,140,40,.1)';
    ctx.fillRect(rear, -hw, L - rear, 2 * hw);
    ctx.strokeStyle = 'rgba(245,117,24,.4)'; ctx.lineWidth = 18; ctx.lineJoin = 'miter'; ctx.beginPath(); // arrows that run the way it will come
    const gap = 180, off = (t * 460) % gap, h = hw * 0.5;
    for (let u = off - gap; u < L + gap; u += gap) { if (u < lead) continue; ctx.moveTo(u - 44, -h); ctx.lineTo(u, 0); ctx.lineTo(u - 44, h); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245,117,24,.95)'; ctx.lineWidth = 6; ctx.setLineDash([32, 22]); ctx.lineDashOffset = -t * 140;
    ctx.beginPath(); ctx.moveTo(rear, -hw + 3); ctx.lineTo(L, -hw + 3); ctx.moveTo(rear, hw - 3); ctx.lineTo(L, hw - 3); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  if (rear > 0) { // the part it has wiped
    const a1 = Math.min(L, rear), a0 = rear - SHINE, from = Math.max(0, a0);
    if (a1 > from) {
      const g = ctx.createLinearGradient(a0, 0, rear, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, 'rgba(236,247,252,.75)'); g.addColorStop(1, 'rgba(214,238,248,.95)'); // wet and clean, with a little blue in it
      ctx.fillStyle = g; ctx.fillRect(from, -hw, a1 - from, 2 * hw);
      ctx.beginPath(); // the marks the bristles leave
      for (let i = 0; i < 9; i++) { const y = (frac(i * 0.618 + 0.21) - 0.5) * 1.84 * hw, x1 = a1 - 40 * frac(i * 0.37), x0 = Math.max(from, x1 - 260 - 420 * frac(i * 0.53)); ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
      ctx.beginPath(); // glints, fixed to the tooth, that twinkle
      for (let i = 0; i < 16; i++) {
        const x = frac(i * 0.618 + b[0] * 0.37) * L, y = (frac(i * 0.371 + b[0] * 0.11) - 0.5) * 1.6 * hw; if (x > a1 - 60 || x < from) continue;
        const k = ((x - a0) / SHINE) * (0.55 + 0.45 * Math.sin(t * 6 + i * 2.3)); if (k > 0.08) star(ctx, x, y, 34 * k);
      }
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(245,117,24,.75)'; ctx.stroke();
    }
  }
  ctx.restore();
}
// The whole toothbrush, drawn standing up off the tooth: its shadow, the bristles pressed on the surface, foam,
// the thick head above them, and the handle climbing away behind.
export function drawBrush(ctx, b, tick, t) {
  if (!b) return;
  const lead = brushLead(b, tick); if (lead <= 0) return;
  const L = brushSpan(b), len = b[8], hw = b[3], w = hw - 8;
  if (lead - len - brushTail(b) > L + 500) return;
  const up = boardVec(b, 0, -LIFT, UPV), sh = boardVec(b, 0.36, 0.5, SHV);
  ctx.save(); brushFrame(ctx, b);
  ctx.translate(0, Math.sin(t * 44) * 6); // it scrubs from side to side as it goes
  const u1 = lead, u0 = lead - len, R = Math.min(120, w * 0.8), zTop = BRISTLE + PLATE, zMid = BRISTLE + PLATE / 2;
  const handle = (ou, ov, k, grow) => { // the outline of the handle, shifted, with every height times k
    ctx.beginPath();
    for (let i = HANDLE.length - 1; i >= 0; i--) { const h = HANDLE[i], z = (zMid + h[2]) * k + grow; ctx.lineTo(u0 - h[0] * w + z * ou, -h[1] * w + z * ov); }
    for (let i = 0; i < HANDLE.length; i++) { const h = HANDLE[i], z = (zMid + h[2]) * k + grow; ctx.lineTo(u0 - h[0] * w + z * ou, h[1] * w + z * ov); }
    ctx.closePath();
  };
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // shadows on the tooth
  ctx.fillStyle = 'rgba(70,45,10,.2)';
  handle(sh.u, sh.v, 1, 0); ctx.fill();
  roundRect(ctx, u0 + zMid * sh.u, -w + zMid * sh.v, len, 2 * w, R); ctx.fill();
  ctx.fillStyle = 'rgba(70,45,10,.22)'; roundRect(ctx, u0 + 8, -w + 10, len - 4, 2 * w - 8, R); ctx.fill(); // where the bristles press
  // tufts of bristles: the tips on the tooth trail a little behind, the roots are up in the head
  const gap = 46, cols = Math.max(1, Math.floor((len - 60) / gap)), rows = Math.max(1, Math.floor((2 * w - 60) / gap));
  const cu = (u0 + u1) / 2 - (cols * gap) / 2, cv = -(rows * gap) / 2, bu = BRISTLE * up.u, bv = BRISTLE * up.v;
  const byRow = b[1] === 0, groups = byRow ? rows : cols, inGroup = byRow ? cols : rows, back = !byRow && b[4] < 0;
  for (let g0 = 0; g0 <= groups; g0++) { // the far rows first, so the near ones stand in front of them
    const g = back ? groups - g0 : g0;
    for (let pass = 0; pass < 3; pass++) {
      ctx.beginPath();
      for (let k = 0; k <= inGroup; k++) {
        const i = byRow ? k : g, j = byRow ? g : k, x = cu + i * gap, y = cv + j * gap;
        const qx = Math.max(u0 + R, Math.min(u1 - R, x)), qy = Math.max(-w + R, Math.min(w - R, y));
        if ((x - qx) * (x - qx) + (y - qy) * (y - qy) > (R - 24) * (R - 24)) continue; // only inside the rounded head
        const outer = j === 0 || j === rows || i === cols || i === 0;
        if (pass && (pass === 2) !== outer) continue;
        const tx = x - 20 + (i - cols / 2) * 3 + Math.sin(t * 38 + i * 2.1 + j) * 4, ty = y + (j - rows / 2) * 5 + Math.cos(t * 41 + j * 1.7 + i) * 4;
        ctx.moveTo(tx, ty); ctx.lineTo(x + bu, y + bv);
      }
      if (pass === 0) { ctx.lineWidth = 38; ctx.strokeStyle = '#3a3a3a'; } else { ctx.lineWidth = 31; ctx.strokeStyle = pass === 2 ? '#FFB877' : '#F4F4F4'; }
      ctx.stroke();
    }
  }
  // foam worked up round the bristles
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const ph = frac(t * 1.1 + i * 0.377), x = u1 + 70 - ph * (len + 330), y = (frac(i * 0.618 + 0.13) - 0.5) * 2.2 * w, q = (11 + 20 * frac(i * 0.271)) * (1 - ph * 0.7);
    ctx.moveTo(x + q, y); ctx.arc(x, y, q, 0, TAU2);
  }
  ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(40,40,40,.35)'; ctx.stroke();
  // the head: its side first, built up in thin slices, then its back
  ctx.lineWidth = 6; ctx.strokeStyle = '#1b1b1b'; ctx.fillStyle = '#C4C8CC';
  for (let k = 0; k <= 7; k++) { const z = BRISTLE + (PLATE * k) / 7; roundRect(ctx, u0 + z * up.u, -w + z * up.v, len, 2 * w, R); ctx.fill(); ctx.stroke(); }
  const tu = zTop * up.u, tv = zTop * up.v;
  let grad = ctx.createLinearGradient(u0 + tu - sh.u * 200, tv - sh.v * 200, u0 + tu + len * 0.5 + sh.u * 260, tv + sh.v * 260);
  grad.addColorStop(0, '#FFFFFF'); grad.addColorStop(1, '#DDE1E4');
  roundRect(ctx, u0 + tu, -w + tv, len, 2 * w, R); ctx.fillStyle = grad; ctx.fill(); ctx.stroke();
  const inset = Math.min(46, w * 0.3); // a rubber pad set into the back of the head
  roundRect(ctx, u0 + tu + inset * 1.5, -w + tv + inset, len - inset * 2.6, 2 * w - 2 * inset, Math.max(10, R - inset));
  ctx.fillStyle = '#FF8C28'; ctx.fill(); ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath();
  for (let x = u0 + inset * 1.5 + 44; x < u1 - inset * 1.1 - 40; x += 44) for (let y = -w + inset + 40; y < w - inset - 30; y += 40) { ctx.moveTo(x + tu + 8, y + tv); ctx.arc(x + tu, y + tv, 8, 0, TAU2); }
  ctx.fillStyle = '#F57518'; ctx.fill();
  const flat = Math.abs(up.v) > Math.abs(up.u); // the light on it, along the edge that faces up the screen
  ctx.beginPath(); ctx.ellipse(u0 + tu + len * 0.5 + (flat ? 0 : Math.sign(up.u) * len * 0.36), tv + (flat ? Math.sign(up.v) * w * 0.8 : 0), flat ? len * 0.3 : len * 0.035, flat ? w * 0.06 : w * 0.5, 0, 0, TAU2);
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fill();
  // the neck and handle, the same way
  ctx.lineWidth = 6; ctx.strokeStyle = '#1b1b1b'; ctx.fillStyle = '#C9600F';
  for (let k = 0; k <= 5; k++) { handle(up.u, up.v, 1, -18 + (36 * k) / 5); ctx.fill(); ctx.stroke(); }
  handle(up.u, up.v, 1, 18);
  grad = ctx.createLinearGradient(0, -w * 0.2, 0, w * 0.2); grad.addColorStop(0, sh.v > 0 ? '#FFA24D' : '#F27A1A'); grad.addColorStop(1, sh.v > 0 ? '#F27A1A' : '#FFA24D');
  ctx.fillStyle = grad; ctx.fill(); ctx.stroke();
  const at = (s, side, out) => { // a point on top of the handle, s head half-widths back and `side` of the way to its edge
    let i = 1; while (i < HANDLE.length - 1 && HANDLE[i][0] < s) i++;
    const a = HANDLE[i - 1], c = HANDLE[i], f = Math.max(0, Math.min(1, (s - a[0]) / (c[0] - a[0]))), z = zMid + 18 + a[2] + (c[2] - a[2]) * f;
    out.u = u0 - s * w + z * up.u; out.v = side * (a[1] + (c[1] - a[1]) * f) * w + z * up.v; return out;
  };
  const P = SHV; // the shadow direction is not needed again
  ctx.beginPath(); // the grip
  for (let s = 4.3; s <= 8.21; s += 0.3) { at(s, -0.62, P); ctx.lineTo(P.u, P.v); }
  for (let s = 8.2; s >= 4.29; s -= 0.3) { at(s, 0.62, P); ctx.lineTo(P.u, P.v); }
  ctx.closePath(); ctx.fillStyle = '#FFE1C2'; ctx.fill(); ctx.lineWidth = 3.5; ctx.stroke();
  ctx.beginPath();
  for (let s = 4.7; s < 8; s += 0.42) { at(s, -0.4, P); ctx.moveTo(P.u, P.v); at(s, 0.4, P); ctx.lineTo(P.u, P.v); }
  ctx.lineWidth = 7; ctx.strokeStyle = '#F57518'; ctx.stroke();
  ctx.beginPath(); at(0.5, 0, P); ctx.moveTo(P.u, P.v); for (let s = 0.9; s <= 3.8; s += 0.4) { at(s, 0, P); ctx.lineTo(P.u, P.v); } // the light along the neck
  ctx.lineWidth = Math.max(5, w * 0.045); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.stroke();
  // drops thrown ahead of it: each one flies up and comes down, with its shadow under it
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const ph = frac(t * 1.7 + i * 0.377), x = u1 + 10 + ph * (110 + 120 * frac(i * 0.77)), y = (frac(i * 0.618 + 0.4) - 0.5) * 2.2 * w + (frac(i * 0.29) - 0.5) * 120 * ph;
      const z = pass ? Math.sin(ph * Math.PI) * (60 + 90 * frac(i * 0.43)) : 0, q = (pass ? 9 : 7) * (1 - ph * 0.5);
      ctx.moveTo(x + z * up.u + q, y + z * up.v); ctx.arc(x + z * up.u, y + z * up.v, q, 0, TAU2);
    }
    if (pass) { ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(40,40,40,.5)'; ctx.stroke(); } else { ctx.fillStyle = 'rgba(70,45,10,.16)'; ctx.fill(); }
  }
  ctx.restore();
}

// ------------------------------------------------------------ little bursts when something happens
export class Fx {
  constructor() { this.p = []; }
  burst(x, y, color, n, speed, size, life = 0.6, dx = 0, dy = 0) { // (dx, dy) throws the lot one way
    if (this.p.length > 400) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU2, v = speed * (0.4 + Math.random() * 0.8), d = 0.5 + Math.random() * 0.7; this.p.push({ x, y, vx: Math.cos(a) * v + dx * d, vy: Math.sin(a) * v + dy * d, r: size * (0.5 + Math.random() * 0.8), t: 0, life: life * (0.7 + Math.random() * 0.6), color }); }
  }
  draw(ctx, dt) {
    const p = this.p; let n = 0;
    for (let i = 0; i < p.length; i++) {
      const q = p[i]; q.t += dt; if (q.t >= q.life) continue;
      q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 3 * dt; q.vy *= 1 - 3 * dt;
      const k = 1 - q.t / q.life;
      ctx.globalAlpha = k; ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (0.5 + 0.5 * k), 0, TAU2); ctx.fill();
      p[n++] = q;
    }
    p.length = n; ctx.globalAlpha = 1;
  }
}

export const clock = (ticks) => { const s = Math.max(0, Math.ceil(ticks / HZ)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
