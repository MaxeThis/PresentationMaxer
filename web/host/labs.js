// Example slides you can play with. In deck/slides.md, `::lab refraction` or `::lab curing` puts one on a slide.
// Each lab is a canvas with a column of controls beside it. Clicks inside a lab never turn the slide; the keys still do.
import { sfx } from './sfx.js';

const CSS = `
.lab { position: absolute; left: 130px; right: 130px; top: 214px; bottom: 76px; display: flex; gap: 34px; font-family: Arial, Helvetica, sans-serif; color: #000; -webkit-user-select: none; user-select: none; }
.lab-stage { position: relative; flex: 1 1 auto; min-width: 0; border-radius: 26px; overflow: hidden; background: #0b0d12; box-shadow: 0 0 0 3px #111; }
.lab-stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; cursor: grab; }
.lab-stage canvas.held { cursor: grabbing; }
.lab-side { flex: 0 0 470px; display: flex; flex-direction: column; gap: 15px; font-size: 24px; line-height: 1.25; }
.lab-h { font-weight: 700; font-size: 20px; letter-spacing: .12em; text-transform: uppercase; color: #666; margin-bottom: 7px; }
.lab-row { display: flex; flex-wrap: wrap; gap: 10px; }
.lab-row + .lab-row { margin-top: 10px; }
.lab button { font: 700 22px Arial, Helvetica, sans-serif; padding: 10px 13px; border: 3px solid #111; border-radius: 13px; background: #fff; color: #111; cursor: pointer; }
.lab button.on { background: #FF8C28; }
.lab button:active { transform: translateY(2px); }
/* a slider: a slot, and a block with rounded corners that runs in it; the slot is lit up to the block */
.lab input[type=range] { -webkit-appearance: none; appearance: none; display: block; box-sizing: border-box; width: 100%; height: 46px; margin: 12px 0 0; padding: 5px; border: 2px solid #111; border-radius: 13px; cursor: pointer; outline: none; touch-action: none;
  background: linear-gradient(90deg, #FFB067, #FF8C28) 5px 5px / calc((100% - 10px - 58px) * var(--p, 0) + 29px) calc(100% - 10px) no-repeat, repeating-linear-gradient(90deg, rgba(0,0,0,.2) 0 2px, transparent 2px 10%) 34px 50% / calc(100% - 68px) 10px no-repeat, #ececec; box-shadow: inset 0 2px 6px rgba(0,0,0,.22); }
.lab input[type=range]::-webkit-slider-runnable-track { height: 100%; background: none; border: 0; }
.lab input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 58px; height: 32px; margin: 0; border: 0; border-radius: 8px; cursor: grab;
  background: linear-gradient(90deg, transparent 20px, rgba(0,0,0,.34) 20px 22px, transparent 22px 28px, rgba(0,0,0,.34) 28px 30px, transparent 30px 36px, rgba(0,0,0,.34) 36px 38px, transparent 38px) 0 50% / 100% 14px no-repeat, linear-gradient(#fff, #dcdde0); box-shadow: 0 1px 0 #fff inset, 0 2px 7px rgba(0,0,0,.45); transition: box-shadow .15s, filter .15s; }
.lab input[type=range]:hover::-webkit-slider-thumb { filter: brightness(1.06); } .lab input[type=range]:active::-webkit-slider-thumb { cursor: grabbing; box-shadow: 0 1px 0 #fff inset, 0 2px 7px rgba(0,0,0,.45), 0 0 0 4px rgba(255,140,40,.45); }
.lab input[type=range]::-moz-range-track { height: 100%; background: none; } .lab input[type=range]::-moz-range-thumb { width: 58px; height: 32px; border: 0; border-radius: 8px; background: linear-gradient(#fff, #dcdde0); box-shadow: 0 2px 7px rgba(0,0,0,.45); }
.lab-big { font: 700 62px Arial, Helvetica, sans-serif; line-height: 1; letter-spacing: -.01em; }
.lab-big small { font-size: 26px; font-weight: 700; margin-left: 8px; }
.lab-bar { height: 14px; border-radius: 9px; background: #e6e6e6; overflow: hidden; margin-top: 8px; }
.lab-bar i { display: block; height: 100%; width: 100%; transform-origin: 0 50%; background: #F57518; }
.lab-read { border: 3px solid #111; border-radius: 16px; padding: 12px 15px; font-size: 23px; }
.lab-read b { font-weight: 700; }
.lab-read .tag { display: inline-block; margin-top: 7px; padding: 4px 12px; border-radius: 99px; background: #111; color: #fff; font-weight: 700; font-size: 20px; }
.lab-read .tag.warn { background: #F57518; color: #111; }
.lab-note { font-size: 17px; line-height: 1.28; color: #666; margin-top: auto; }
/* the whole screen: the picture runs edge to edge, and words and buttons lie straight on it */
.inner.full { background: #000; }
.inner.full .blk { position: relative; z-index: 3; color: #fff; pointer-events: none; text-shadow: 0 2px 22px rgba(0,0,0,.85); }
#slide .inner.full .blk h2 { font-size: 60px; margin: -44px 0 0 -50px; }
.inner.full .pageno { display: none; }
.lab.whole { inset: 0; gap: 0; color: #fff; }
.whole .lab-stage { position: absolute; inset: 0; border-radius: 0; box-shadow: none; }
.whole button { background: rgba(16,18,24,.38); color: #fff; border: 2px solid rgba(255,255,255,.42); border-radius: 99px; padding: 11px 21px; text-shadow: 0 1px 8px rgba(0,0,0,.8); }
.whole button:hover { border-color: #fff; }
.whole button.on { background: #FF8C28; border-color: #FF8C28; color: #111; text-shadow: none; }
.whole .lab-side { position: absolute; z-index: 2; right: 0; top: 0; bottom: 0; width: 600px; padding: 70px 70px 60px 110px; gap: 24px; justify-content: center; pointer-events: none; background: linear-gradient(90deg, transparent, rgba(5,7,11,.8) 45%); text-shadow: 0 1px 10px rgba(0,0,0,.8); }
.whole .lab-side button, .whole .lab-side input { pointer-events: auto; }
.whole .lab-h, .whole .lab-note { color: rgba(255,255,255,.62); }
.whole .lab-note { margin-top: 0; font-size: 16px; }
.whole .lab-read { border: 0; padding: 0; border-radius: 0; font-size: 25px; }
.whole .lab-read .tag { background: rgba(255,255,255,.16); } .whole .lab-read .tag.warn { background: #F57518; }
/* on the dark */
.whole input[type=range] { border-color: rgba(255,255,255,.3); background-color: rgba(14,16,21,.72); background-image: linear-gradient(90deg, #C9600F, #FF8C28), repeating-linear-gradient(90deg, rgba(255,255,255,.22) 0 2px, transparent 2px 10%); box-shadow: inset 0 2px 8px rgba(0,0,0,.7), 0 4px 18px rgba(0,0,0,.35); }
.whole .lab-bar { background: rgba(255,255,255,.2); }
`;
let styled = false;
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TAU = Math.PI * 2;

// The shared frame: a canvas that fills the left side at the screen's own sharpness, and a column for controls.
function frame(root) {
  if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }
  root.innerHTML = '';
  const stage = h('div', 'lab-stage'), cv = h('canvas'), side = h('div', 'lab-side');
  stage.append(cv); root.append(stage, side);
  const F = { root, stage, cv, side, ctx: cv.getContext('2d'), w: 0, h: 0, k: 1, alive: true, raf: 0, draw: null };
  const fit = () => {
    const w = stage.clientWidth, hh = stage.clientHeight; if (!w || !hh) return;
    const r = stage.getBoundingClientRect();
    F.k = clamp((r.width / w) * (devicePixelRatio || 1), 1, 2.5); F.w = w; F.h = hh;
    cv.width = Math.round(w * F.k); cv.height = Math.round(hh * F.k);
  };
  const ro = new ResizeObserver(fit); ro.observe(stage); addEventListener('resize', fit); fit();
  F.at = (e) => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) * F.w) / r.width, y: ((e.clientY - r.top) * F.h) / r.height }; };
  const quiet = (e) => e.stopPropagation(); // a click in here is for the lab, not for the deck
  root.addEventListener('click', quiet);
  let last = 0;
  const tick = (now) => {
    if (!F.alive) return;
    F.raf = requestAnimationFrame(tick);
    if (!F.w) { fit(); return; }
    F.whole = root.classList.contains('whole'); F.use = F.whole ? F.w - 470 : F.w; // (how much of the width is clear of the controls)
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    F.ctx.setTransform(F.k, 0, 0, F.k, 0, 0);
    if (F.draw) F.draw(now / 1000, dt);
  };
  F.raf = requestAnimationFrame(tick);
  F.destroy = () => { F.alive = false; cancelAnimationFrame(F.raf); ro.disconnect(); removeEventListener('resize', fit); root.removeEventListener('click', quiet); root.innerHTML = ''; };
  // a row of buttons where one is lit; picking one blurs it, so Space and the arrows go back to the deck
  F.choice = (parent, items, get, set) => {
    const row = h('div', 'lab-row'); parent.append(row);
    const btns = items.map(([value, label]) => { const b = h('button', '', label); b.addEventListener('click', () => { set(value); b.blur(); paint(); }); row.append(b); return [value, b]; });
    const paint = () => { for (const [v, b] of btns) b.classList.toggle('on', v === get()); };
    paint(); return paint;
  };
  F.group = (title) => { const g = h('div', 'lab-group'); if (title) g.append(h('div', 'lab-h', title)); side.append(g); return g; };
  return F;
}

// ------------------------------------------------------------ light bends
// The torch, drawn pointing along +x with its glass at x = 40. Its head is as wide as the light that leaves it: `n` rays spread over `wide`.
function torch(ctx, n, wide) {
  const H = Math.max(25, wide / 2 + 13), B = clamp(H * 0.56, 17, 40), L = clamp(B * 5.4, 120, 190), k = 40 - clamp(H * 0.5, 22, 74), body = (x0, x1, h, stops) => { const g = ctx.createLinearGradient(0, -h, 0, h); for (const [a, c] of stops) g.addColorStop(a, c); ctx.fillStyle = g; return [x0, -h, x1 - x0, 2 * h]; };
  const METAL = [[0, '#14161a'], [0.16, '#4b515c'], [0.3, '#a4acb9'], [0.4, '#5b626e'], [0.72, '#23262c'], [0.9, '#3a3f49'], [1, '#0b0c0e']];
  ctx.save(); ctx.lineJoin = 'round'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
  ctx.beginPath(); ctx.roundRect(...body(-L, k - 20, B, METAL), [B * 0.35, 4, 4, B * 0.35]); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.beginPath(); ctx.roundRect(...body(-L - 7, -L + 12, B * 0.86, METAL), 5); ctx.fill();                                       // the tail cap
  ctx.save(); ctx.beginPath(); ctx.rect(-L + 22, -B, L + k - 78, 2 * B); ctx.clip(); ctx.lineWidth = 1.6;                              // the grip, cut in diamonds
  for (let x = -L - 2 * B; x < k; x += 8) { ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.moveTo(x, -B); ctx.lineTo(x + 2 * B, B); ctx.moveTo(x + 2 * B, -B); ctx.lineTo(x, B); ctx.stroke(); } ctx.restore();
  ctx.beginPath(); ctx.roundRect(...body(k - 52, k - 40, B * 1.05, [[0, '#7a3a06'], [0.3, '#FFB067'], [0.5, '#FF8C28'], [1, '#6b3205']]), 3); ctx.fill();    // a ring
  ctx.fillStyle = '#0d0e11'; ctx.beginPath(); ctx.roundRect(k - 38, -B - 3, 14, 9, 3); ctx.fill();                                    // the switch
  body(0, 0, H, METAL); ctx.beginPath(); ctx.moveTo(k - 22, -B); ctx.bezierCurveTo(k - 4, -B, k - 6, -H, k + 14, -H); ctx.lineTo(33, -H); ctx.lineTo(33, H); ctx.lineTo(k + 14, H); ctx.bezierCurveTo(k - 6, H, k - 4, B, k - 22, B); ctx.closePath(); ctx.fill(); // the head opens out
  ctx.beginPath(); ctx.roundRect(...body(29, 40, H, [[0, '#22252b'], [0.25, '#c9d0db'], [0.5, '#6d7480'], [1, '#121316']]), 3); ctx.fill();            // the bezel
  const g = ctx.createLinearGradient(0, -H, 0, H); g.addColorStop(0, '#ffe9b8'); g.addColorStop(0.5, '#fffdf2'); g.addColorStop(1, '#ffe9b8'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(40, 0, 5.5, H - 4, 0, 0, TAU); ctx.fill(); // the glass
  ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const y = n > 1 ? (i / (n - 1) - 0.5) * wide : 0, r = ctx.createRadialGradient(41, y, 0, 41, y, 22); r.addColorStop(0, 'rgba(255,250,225,.95)'); r.addColorStop(1, 'rgba(255,210,120,0)'); ctx.fillStyle = r; ctx.fillRect(19, y - 22, 44, 44); } // a lamp for every ray
  ctx.restore();
}
// A torch you can move and aim, and a shape made of something denser than air. Every ray is traced with Snell's law:
// n1 sin(angle in) = n2 sin(angle out). Past the critical angle there is no way out, and all of it reflects.
const COLOURS = [[660, '255,45,45'], [612, '255,140,0'], [580, '255,225,0'], [545, '70,255,70'], [500, '0,215,255'], [465, '50,95,255'], [430, '160,70,255']];
const MATS = [[1.33, 'Water'], [1.5, 'Glass'], [1.62, 'Enamel'], [2.42, 'Diamond']];
function refraction(root) {
  const F = frame(root), ctx = F.ctx;
  const SCENES = {
    block: { rays: 3, white: true, src: [0.17, 0.29], aim: [0.5, 0.5] },
    prism: { rays: 1, white: true, src: [0.1, 0.66], aim: [0.43, 0.5] },
    lens: { rays: 11, white: false, src: [0.09, 0.5], aim: [0.5, 0.5] },
    water: { rays: 1, white: false, src: [0.2, 0.86], aim: [0.47, 0.45] },
  };
  const st = { scene: 'block', n: 1.5, white: true, rays: 3, sx: 0, sy: 0, ang: 0, ox: 0, oy: 0, drag: null, placed: false, info: null, tir: false };
  const place = () => { const sc = SCENES[st.scene]; st.sx = sc.src[0] * F.use + (F.whole ? 40 : 0); st.sy = sc.src[1] * F.h; st.ox = F.use * 0.52; st.oy = F.h * 0.5; st.ang = Math.atan2(sc.aim[1] * F.h - st.sy, sc.aim[0] * F.use - st.sx); st.placed = true; };

  // controls
  let g = F.group('Shape');
  F.choice(g, [['block', 'Block'], ['prism', 'Prism'], ['lens', 'Lens'], ['water', 'Under water']], () => st.scene, (v) => { st.scene = v; const sc = SCENES[v]; st.rays = sc.rays; st.white = sc.white; place(); paintLight(); paintRays(); });
  g = F.group('Made of');
  const paintMat = F.choice(g, MATS, () => st.n, (v) => { st.n = v; slider.value = v; label(); });
  const slider = h('input'); slider.type = 'range'; slider.min = 1; slider.max = 2.5; slider.step = 0.01; slider.value = st.n; g.append(slider);
  const nText = h('div', '', ''); g.append(nText);
  const label = () => { nText.innerHTML = `Refractive index <b>n = ${st.n.toFixed(2)}</b>`; };
  slider.addEventListener('input', () => { st.n = parseFloat(slider.value); label(); paintMat(); });
  slider.addEventListener('change', () => slider.blur());
  label();
  g = F.group('Light');
  const paintLight = F.choice(g, [[true, 'White'], [false, 'One colour']], () => st.white, (v) => { st.white = v; });
  const paintRays = F.choice(g, [[1, '1 ray'], [3, '3 rays'], [11, '11 rays']], () => st.rays, (v) => { st.rays = v; });
  const read = h('div', 'lab-read'); F.side.append(read);
  F.side.append(h('div', 'lab-note', 'Drag the torch to move it, or anywhere else to aim it. The shape moves too. The spread of colours is drawn three times too wide, so you can see it.'));

  // the shape, as edges with a normal at each end (so a lens bends light smoothly, not in facets)
  let segs = [], outline = [];
  const build = () => {
    const u = F.h, cx = st.ox, cy = st.oy; let pts = [], nor = null;
    if (st.scene === 'block') { const a = u * 0.33, b = u * 0.2; pts = [[cx - a, cy - b], [cx + a, cy - b], [cx + a, cy + b], [cx - a, cy + b]]; }
    else if (st.scene === 'prism') { const s = u * 0.34; pts = [[cx, cy - s * 1.1], [cx + s * 1.1, cy + s * 0.8], [cx - s * 1.1, cy + s * 0.8]]; }
    else if (st.scene === 'lens') {
      const hh = u * 0.34, sag = u * 0.085, R = (hh * hh + sag * sag) / (2 * sag), a0 = Math.asin(hh / R), N = 26; nor = [];
      for (let i = 0; i <= N; i++) { const a = -a0 + (2 * a0 * i) / N; pts.push([cx - (R - sag) + R * Math.cos(a), cy + R * Math.sin(a)]); nor.push([Math.cos(a), Math.sin(a)]); }
      for (let i = 0; i <= N; i++) { const a = a0 - (2 * a0 * i) / N; pts.push([cx + (R - sag) - R * Math.cos(a), cy + R * Math.sin(a)]); nor.push([-Math.cos(a), Math.sin(a)]); }
    } else { const y = F.h * 0.46; pts = [[-4000, y], [F.w + 4000, y], [F.w + 4000, F.h + 4000], [-4000, F.h + 4000]]; }
    let mx = 0, my = 0; for (const p of pts) { mx += p[0]; my += p[1]; } mx /= pts.length; my /= pts.length;
    segs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], j = (i + 1) % pts.length;
      let nx = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if (nx * ((a[0] + b[0]) / 2 - mx) + ny * ((a[1] + b[1]) / 2 - my) < 0) { nx = -nx; ny = -ny; }
      const smooth = nor && Math.hypot(nor[i][0] - nor[j][0], nor[i][1] - nor[j][1]) < 0.5; // not across the lens's sharp rim
      segs.push(smooth ? [a[0], a[1], b[0], b[1], nor[i][0], nor[i][1], nor[j][0], nor[j][1]] : [a[0], a[1], b[0], b[1], nx, ny, nx, ny]);
    }
    outline = pts;
  };
  const inside = (x, y) => { let c = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const a = outline[i], b = outline[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

  // tracing
  const lines = []; // x0, y0, x1, y1, strength, colour, distance from the torch
  const HIT = { t: 0, nx: 0, ny: 0 };
  const cast = (ox, oy, dx, dy) => {
    let best = Infinity;
    for (const s of segs) {
      const ex = s[2] - s[0], ey = s[3] - s[1], den = dx * ey - dy * ex; if (den > -1e-9 && den < 1e-9) continue;
      const t = ((s[0] - ox) * ey - (s[1] - oy) * ex) / den; if (t < 1e-3 || t >= best) continue;
      const q = ((s[0] - ox) * dy - (s[1] - oy) * dx) / den; if (q < 0 || q > 1) continue;
      best = t; let nx = s[4] + (s[6] - s[4]) * q, ny = s[5] + (s[7] - s[5]) * q; const l = Math.hypot(nx, ny) || 1; HIT.nx = nx / l; HIT.ny = ny / l;
    }
    HIT.t = best; return best < Infinity;
  };
  const trace = (ox, oy, dx, dy, power, depth, col, n, dist, main) => {
    const hit = cast(ox, oy, dx, dy), t = hit ? HIT.t : 5000, ex = ox + dx * t, ey = oy + dy * t;
    lines.push(ox, oy, ex, ey, power, col, dist);
    if (!hit || depth > 7) return;
    let nx = HIT.nx, ny = HIT.ny; const entering = dx * nx + dy * ny < 0, n1 = entering ? 1 : n, n2 = entering ? n : 1;
    if (!entering) { nx = -nx; ny = -ny; }
    const cosi = -(dx * nx + dy * ny), eta = n1 / n2, k = 1 - eta * eta * (1 - cosi * cosi);
    const rx = dx + 2 * cosi * nx, ry = dy + 2 * cosi * ny;
    if (main && !st.info) st.info = { x: ex, y: ey, nx, ny, dx, dy, n1, n2, in: Math.acos(clamp(cosi, -1, 1)), out: k < 0 ? null : Math.acos(Math.sqrt(k)), tx: 0, ty: 0 };
    if (k < 0) { if (power > 0.3) st.tir = true; trace(ex, ey, rx, ry, power, depth + 1, col, n, dist + t, false); return; }
    const cost = Math.sqrt(k), tx = eta * dx + (eta * cosi - cost) * nx, ty = eta * dy + (eta * cosi - cost) * ny;
    if (main && st.info && st.info.x === ex && st.info.y === ey) { st.info.tx = tx; st.info.ty = ty; }
    const rs = (n1 * cosi - n2 * cost) / (n1 * cosi + n2 * cost), rp = (n1 * cost - n2 * cosi) / (n1 * cost + n2 * cosi), refl = clamp((rs * rs + rp * rp) / 2, 0, 1);
    trace(ex, ey, tx, ty, power * (1 - refl), depth + 1, col, n, dist + t, false);
    if (power * refl > 0.035) trace(ex, ey, rx, ry, power * refl, depth + 1, col, n, dist + t, false);
  };

  // the mouse or finger
  const handle = () => ({ x: st.sx + Math.cos(st.ang) * 150, y: st.sy + Math.sin(st.ang) * 150 });
  const onTorch = (p) => { const x = p.x - st.sx, y = p.y - st.sy, c = Math.cos(st.ang), s = Math.sin(st.ang), a = x * c + y * s, b = Math.abs(y * c - x * s), hw = (st.rays > 1 ? (st.scene === 'lens' ? F.h * 0.5 : F.h * 0.085) : 0) / 2 + 24; return a > -190 && a < 50 && b < (a > -40 ? hw : Math.min(hw, 44)); };
  const down = (e) => {
    const p = F.at(e), hd = handle(); try { F.cv.setPointerCapture(e.pointerId); } catch { /* an old browser */ } F.cv.classList.add('held');
    if (Math.hypot(p.x - hd.x, p.y - hd.y) < 38) st.drag = { kind: 'aim' };
    else if (onTorch(p)) st.drag = { kind: 'move', dx: st.sx - p.x, dy: st.sy - p.y };
    else if (st.scene !== 'water' && inside(p.x, p.y)) st.drag = { kind: 'shape', dx: st.ox - p.x, dy: st.oy - p.y };
    else { st.drag = { kind: 'aim' }; st.ang = Math.atan2(p.y - st.sy, p.x - st.sx); }
  };
  const move = (e) => {
    const d = st.drag; if (!d) return; const p = F.at(e);
    if (d.kind === 'aim') { if (Math.hypot(p.x - st.sx, p.y - st.sy) > 12) st.ang = Math.atan2(p.y - st.sy, p.x - st.sx); }
    else if (d.kind === 'move') { st.sx = clamp(p.x + d.dx, 30, F.w - 30); st.sy = clamp(p.y + d.dy, 30, F.h - 30); }
    else { st.ox = clamp(p.x + d.dx, 80, F.w - 80); st.oy = clamp(p.y + d.dy, 80, F.h - 80); }
  };
  const up = () => { st.drag = null; F.cv.classList.remove('held'); };
  F.cv.addEventListener('pointerdown', down); F.cv.addEventListener('pointermove', move); F.cv.addEventListener('pointerup', up); F.cv.addEventListener('pointercancel', up);

  const deg = (r) => ((r * 180) / Math.PI).toFixed(1) + '°';
  let lastRead = '', wasTir = null, wasHit = null;
  F.draw = (t) => {
    if (!st.placed) place();
    build();
    const w = F.w, hh = F.h, u = hh;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0b0d12'; ctx.fillRect(0, 0, w, hh);
    ctx.fillStyle = 'rgba(255,255,255,.055)'; for (let x = 40; x < w; x += 40) for (let y = 40; y < hh; y += 40) ctx.fillRect(x - 1, y - 1, 2, 2);
    // the shape
    ctx.beginPath(); outline.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
    const water = st.scene === 'water';
    ctx.fillStyle = water ? 'rgba(40,130,220,.2)' : 'rgba(150,200,255,.11)'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = water ? 'rgba(140,205,255,.75)' : 'rgba(205,228,255,.6)'; ctx.stroke();
    ctx.font = '600 22px Arial, sans-serif'; ctx.fillStyle = 'rgba(210,230,255,.62)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (water) { ctx.textAlign = 'right'; ctx.fillText('air  n = 1.00', F.use - 24, hh * 0.46 - 26); ctx.fillText('n = ' + st.n.toFixed(2), F.use - 24, hh * 0.46 + 28); }
    else ctx.fillText('n = ' + st.n.toFixed(2), st.ox, st.scene === 'prism' ? st.oy + u * 0.14 : st.scene === 'lens' ? st.oy + u * 0.34 + 26 : st.oy);
    // the rays
    lines.length = 0; st.info = null; st.tir = false;
    const dx = Math.cos(st.ang), dy = Math.sin(st.ang), N = st.rays, wide = N > 1 ? (st.scene === 'lens' ? u * 0.5 : u * 0.085) : 0;
    const cols = st.white ? COLOURS : [[0, '255,150,40']];
    for (let c = 0; c < cols.length; c++) {
      const nm = cols[c][0], n = nm ? Math.max(1, st.n + (st.n - 1) * 0.00835 * 3 * (1e6 / (nm * nm) - 1e6 / (545 * 545))) : st.n; // glass spreads colours: bluer light sees a higher n
      for (let i = 0; i < N; i++) { const off = N > 1 ? (i / (N - 1) - 0.5) * wide : 0; trace(st.sx - dy * off + dx * 40, st.sy + dx * off + dy * 40, dx, dy, 1, 0, c, n, 0, c === Math.floor(cols.length / 2) && i === Math.floor(N / 2)); }
    }
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const base = st.white ? 0.36 : 0.95;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < lines.length; i += 7) {
        const p = Math.pow(lines[i + 4], 0.6);
        ctx.strokeStyle = `rgba(${cols[lines[i + 5]][1]},${(pass ? base * p : base * p * 0.16).toFixed(3)})`; ctx.lineWidth = pass ? 3 : 13;
        ctx.beginPath(); ctx.moveTo(lines[i], lines[i + 1]); ctx.lineTo(lines[i + 2], lines[i + 3]); ctx.stroke();
      }
    }
    ctx.setLineDash([5, 46]); ctx.lineWidth = 3.4; // sparks that run along each ray, to show which way the light goes
    for (let i = 0; i < lines.length; i += 7) {
      if (lines[i + 4] < 0.12) continue;
      ctx.lineDashOffset = -(t * 190 - lines[i + 6]) % 51; ctx.strokeStyle = `rgba(255,255,255,${(0.5 * lines[i + 4] * (st.white ? 0.3 : 1)).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(lines[i], lines[i + 1]); ctx.lineTo(lines[i + 2], lines[i + 3]); ctx.stroke();
    }
    ctx.setLineDash([]); ctx.globalCompositeOperation = 'source-over';
    // the angles at the first surface the middle ray meets
    const I = st.info;
    if (I) {
      ctx.setLineDash([9, 9]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.moveTo(I.x + I.nx * 130, I.y + I.ny * 130); ctx.lineTo(I.x - I.nx * 130, I.y - I.ny * 130); ctx.stroke(); ctx.setLineDash([]);
      const arc = (ax, ay, bx, by, r, col, text) => { // from direction a to direction b, the short way round
        const a0 = Math.atan2(ay, ax); let d = Math.atan2(by, bx) - a0; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
        ctx.beginPath(); ctx.arc(I.x, I.y, r, a0, a0 + d, d < 0); ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke();
        const m = a0 + d / 2; ctx.fillStyle = col; ctx.font = '700 22px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, I.x + Math.cos(m) * (r + 34), I.y + Math.sin(m) * (r + 34));
      };
      arc(I.nx, I.ny, -I.dx, -I.dy, 62, '#FF9C45', deg(I.in));
      if (I.out != null) arc(-I.nx, -I.ny, I.tx, I.ty, 78, '#7FD4FF', deg(I.out));
    }
    // the torch and its aiming ring
    const hd = handle();
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 2; ctx.setLineDash([4, 8]); ctx.beginPath(); ctx.moveTo(st.sx, st.sy); ctx.lineTo(hd.x, hd.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(hd.x, hd.y, 17, 0, TAU); ctx.fillStyle = 'rgba(11,13,18,.7)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(hd.x, hd.y, 5, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.save(); ctx.translate(st.sx, st.sy); ctx.rotate(st.ang);
    torch(ctx, N, wide);
    ctx.restore();
    // the numbers beside it
    const crit = st.n > 1 ? Math.asin(1 / st.n) : null;
    let html = '';
    if (I) {
      const s1 = Math.sin(I.in), a = `<b>In ${deg(I.in)}</b>, `;
      html = I.out == null ? a + '<b>no way out</b><br>' : a + `<b>out ${deg(I.out)}</b><br>${I.n1.toFixed(2)} × ${s1.toFixed(3)} = ${I.n2.toFixed(2)} × ${Math.sin(I.out).toFixed(3)}<br>`;
    } else html = 'The light misses the shape.<br>';
    if (crit != null) html += `Critical angle inside: <b>${deg(crit)}</b><br>`;
    html += st.tir ? '<span class="tag warn">Total internal reflection</span>' : '<span class="tag">n₁ sin θ₁ = n₂ sin θ₂</span>';
    if (html !== lastRead) { lastRead = html; read.innerHTML = html; }
    if (st.tir !== wasTir) { if (st.tir && wasTir != null) sfx.glint(0.6); wasTir = st.tir; }
    const hit = I ? 1 : 0; if (hit !== wasHit) { if (hit && wasHit != null) sfx.glint(0); wasHit = hit; }
  };
  return F;
}

// ------------------------------------------------------------ the curing light
// A tooth with a 2 mm layer of unset resin, and a light guide you move. The model is kept simple on purpose:
// every tip passes the same power, the beam spreads at a fixed angle, and resin dims the light as it goes down.
const POWER = 500;            // milliwatts leaving the tip, whatever its size
const SPREAD = Math.tan((12 * Math.PI) / 180); // the beam widens 12 degrees each side
const MU = 0.7;               // resin: the light falls by e every 1.43 mm, so it halves about every millimetre
const NEED = 3.5;             // joules per square centimetre a spot of resin needs to set
const LAYER = 2, HALF = 3.25; // the resin layer: 2 mm deep, 6.5 mm wide
const BINS = 66;
function curing(root) {
  const F = frame(root), ctx = F.ctx;
  const st = { tip: 8, d: 2, off: 0, dose: new Float32Array(BINS), cure: 0, total: 0, wave: false, wt: 0, drag: null };
  const spot = () => st.tip / 2 + st.d * SPREAD;                              // radius of the lit spot on the tooth, mm
  const atTip = () => POWER / (Math.PI * Math.pow(st.tip / 20, 2));           // mW/cm² at the tip's face
  const onTooth = () => POWER / (Math.PI * Math.pow(spot() / 10, 2));         // mW/cm² in the middle of the spot
  const lightAt = (x) => { const r = spot(), e = clamp((r + 0.5 - Math.abs(x - st.off)) / 1.0, 0, 1); return onTooth() * e * e * (3 - 2 * e); }; // soft at the rim
  const reset = () => { if (lamp) lamp.set(0); st.dose.fill(0); st.cure = 0; st.total = 0; };

  let g = F.group('Tip size');
  F.choice(g, [[6, '6 mm'], [8, '8 mm'], [10, '10 mm'], [13, '13 mm']], () => st.tip, (v) => { st.tip = v; });
  g = F.group('Light on the tooth');
  const big = h('div', 'lab-big'); const bar = h('div', 'lab-bar'); const fill = h('i'); bar.append(fill); const sub = h('div'); sub.style.marginTop = '7px'; g.append(big, bar, sub);
  g = F.group('Distance from the tooth');
  const slider = h('input'); slider.type = 'range'; slider.min = 0; slider.max = 10; slider.step = 0.1; slider.value = st.d; g.append(slider);
  slider.addEventListener('input', () => { st.d = parseFloat(slider.value); st.wave = false; paintWave(); }); slider.addEventListener('change', () => slider.blur());
  const row = h('div', 'lab-row'); g.append(row);
  const waveBtn = h('button', '', 'Move in and out'); row.append(waveBtn);
  const paintWave = () => waveBtn.classList.toggle('on', st.wave);
  waveBtn.addEventListener('click', () => { st.wave = !st.wave; st.wt = Math.acos(clamp(1 - st.d / 4.5, -1, 1)); paintWave(); waveBtn.blur(); });
  g = F.group('Cure for');
  const row2 = h('div', 'lab-row'); g.append(row2);
  for (const s of [10, 20]) { const b = h('button', '', s + ' s'); b.addEventListener('click', () => { st.cure = s; st.total = s; b.blur(); sfx.beep(1900, 0.12); }); row2.append(b); }
  const rb = h('button', '', 'Start over'); rb.addEventListener('click', () => { reset(); rb.blur(); }); row2.append(rb);
  const read = h('div', 'lab-read'); F.side.append(read);
  F.side.append(h('div', 'lab-note', 'A simple model. Every tip passes the same 500 mW, the beam spreads 12° each side, and resin halves the light about every millimetre. Real lights differ: use the maker\'s numbers.'));

  // the mouse or finger moves the light
  let S = 40, cx = 0, cy = 0; // pixels per millimetre, and where the middle of the tooth's top is
  F.cv.addEventListener('pointerdown', (e) => { const p = F.at(e); try { F.cv.setPointerCapture(e.pointerId); } catch { /* an old browser */ } F.cv.classList.add('held'); st.drag = { x: p.x, y: p.y, d: st.d, off: st.off }; st.wave = false; paintWave(); });
  F.cv.addEventListener('pointermove', (e) => { const d = st.drag; if (!d) return; const p = F.at(e); st.d = clamp(d.d - (p.y - d.y) / S, 0, 10); st.off = clamp(d.off + (p.x - d.x) / S, -5, 5); });
  const up = () => { st.drag = null; F.cv.classList.remove('held'); };
  F.cv.addEventListener('pointerup', up); F.cv.addEventListener('pointercancel', up);

  const X = (mm) => cx + mm * S, Y = (mm) => cy + mm * S;
  const crown = (ox, cavity) => { // the outline of a molar's crown, in millimetres from the middle of its top
    const x = (v) => X(ox + v);
    ctx.beginPath(); ctx.moveTo(x(-4.3), Y(7.6));
    ctx.bezierCurveTo(x(-5.2), Y(5.6), x(-6.1), Y(3.4), x(-5.5), Y(1.2));
    ctx.bezierCurveTo(x(-5.2), Y(-0.2), x(-4.7), Y(-1.1), x(-4.1), Y(-1.1));
    if (cavity) { ctx.quadraticCurveTo(x(-3.6), Y(-1.0), x(-HALF), Y(0)); ctx.lineTo(x(HALF), Y(0)); ctx.quadraticCurveTo(x(3.6), Y(-1.0), x(4.1), Y(-1.1)); }
    else { ctx.bezierCurveTo(x(-3.0), Y(-1.0), x(-1.6), Y(0.9), x(0), Y(0.2)); ctx.bezierCurveTo(x(1.6), Y(0.9), x(3.0), Y(-1.0), x(4.1), Y(-1.1)); }
    ctx.bezierCurveTo(x(4.7), Y(-1.1), x(5.2), Y(-0.2), x(5.5), Y(1.2));
    ctx.bezierCurveTo(x(6.1), Y(3.4), x(5.2), Y(5.6), x(4.3), Y(7.6));
    ctx.closePath();
  };
  let lastRead = '', lastBig = '', lamp = null; const gone = F.destroy; F.destroy = () => { if (lamp && lamp.alive()) lamp.stop(); gone(); };
  F.draw = (t, dt) => {
    const w = F.w, hh = F.h; S = hh / 19.5; cx = F.use * (F.whole ? 0.56 : 0.43); cy = hh * 0.6;
    if (st.wave) { st.wt += dt * 1.1; st.d = 4.5 * (1 - Math.cos(st.wt)); }
    if (document.activeElement !== slider) slider.value = st.d;
    if (st.cure > 0) { // five seconds of light pass in each second on the slide
      const step = Math.min(st.cure, dt * 5), was = st.total - st.cure; st.cure -= step; const is = st.total - st.cure;
      if (!lamp || !lamp.alive()) lamp = sfx.hum('sawtooth', 420); if (lamp) lamp.set(0.07, 118); // the lamp's fan; a beep every five seconds, and two when it is done
      if (st.cure <= 1e-6) { st.cure = 0; if (lamp) lamp.set(0); sfx.beep(1900, 0.09); sfx.beep(1900, 0.09, 0.15); } else if (Math.floor(is / 5) > Math.floor(was / 5)) sfx.beep(1500, 0.06);
      for (let i = 0; i < BINS; i++) st.dose[i] += (lightAt(-HALF + ((i + 0.5) / BINS) * 2 * HALF) / 1000) * step;
    }
    const r = spot(), irr = onTooth(), tipIrr = atTip(), on = st.cure > 0;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0b0d12'; ctx.fillRect(0, 0, w, hh);
    // the gum behind, the neighbours, then the tooth
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    for (const ox of [-11.6, 11.6]) { crown(ox, false); ctx.fillStyle = '#8f8a7c'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke(); }
    crown(0, true); ctx.fillStyle = '#F6F1E4'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#000'; ctx.stroke();
    ctx.save(); crown(0, true); ctx.clip();
    ctx.beginPath(); ctx.moveTo(X(-3.7), Y(7.8)); ctx.bezierCurveTo(X(-4.7), Y(5.2), X(-4.6), Y(2.6), X(-3.7), Y(1.25)); ctx.lineTo(X(3.7), Y(1.25)); ctx.bezierCurveTo(X(4.6), Y(2.6), X(4.7), Y(5.2), X(3.7), Y(7.8)); ctx.closePath();
    ctx.fillStyle = '#E7CF95'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(-1.8), Y(7.8)); ctx.bezierCurveTo(X(-2.5), Y(5.8), X(-2.1), Y(4.6), X(-1.55), Y(3.7)); ctx.bezierCurveTo(X(-1.2), Y(4.5), X(-0.6), Y(4.7), X(0), Y(4.6)); ctx.bezierCurveTo(X(0.6), Y(4.7), X(1.2), Y(4.5), X(1.55), Y(3.7)); ctx.bezierCurveTo(X(2.1), Y(4.6), X(2.5), Y(5.8), X(1.8), Y(7.8)); ctx.closePath();
    ctx.fillStyle = '#E58A8A'; ctx.fill(); ctx.stroke();
    ctx.restore();
    // the resin: unset, with the set part drawn over it from the top down
    const x0 = X(-HALF), x1 = X(HALF), y0 = Y(0), y1 = Y(LAYER);
    ctx.beginPath(); ctx.roundRect(x0, y0, x1 - x0, y1 - y0, [0, 0, S * 0.45, S * 0.45]);
    ctx.fillStyle = '#C9A85A'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.beginPath(); ctx.moveTo(x0, y0);
    let minDeep = LAYER, midDeep = 0, edgeDeep = LAYER;
    for (let i = 0; i < BINS; i++) {
      const deep = st.dose[i] > NEED ? Math.min(LAYER, Math.log(st.dose[i] / NEED) / MU) : 0;
      if (deep < minDeep) minDeep = deep; if (i === BINS >> 1) midDeep = deep; if (i < 4 || i >= BINS - 4) edgeDeep = Math.min(edgeDeep, deep);
      ctx.lineTo(x0 + ((i + 0.5) / BINS) * (x1 - x0), y0 + deep * S);
    }
    ctx.lineTo(x1, y0); ctx.closePath(); ctx.fillStyle = '#FBF7EA'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#F57518'; ctx.stroke();
    // the light going down into the resin, dimmer the deeper it goes
    const glow = clamp(irr / 1800, 0.12, 1) * (on ? 1 : 0.55);
    const gr = ctx.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, `rgba(70,150,255,${(0.75 * glow).toFixed(3)})`); gr.addColorStop(1, `rgba(70,150,255,${(0.75 * glow * Math.exp(-MU * LAYER)).toFixed(3)})`);
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = gr; ctx.fillRect(X(st.off - r), y0, 2 * r * S, y1 - y0); ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    ctx.beginPath(); ctx.roundRect(x0, y0, x1 - x0, y1 - y0, [0, 0, S * 0.45, S * 0.45]); ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();
    // the gum in front
    ctx.beginPath(); ctx.moveTo(-10, Y(8.2));
    for (let mm = -22; mm <= 22; mm += 0.5) ctx.lineTo(X(mm), Y(7.1 + 0.55 * Math.cos((mm / 11.6) * TAU)));
    ctx.lineTo(w + 10, Y(8.2)); ctx.lineTo(w + 10, hh + 10); ctx.lineTo(-10, hh + 10); ctx.closePath();
    ctx.fillStyle = '#D9777F'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#000'; ctx.stroke();
    // the beam
    const ty = Y(-st.d), tl = X(st.off - st.tip / 2), tr = X(st.off + st.tip / 2), flick = on ? 0.9 + 0.1 * Math.sin(t * 40) : 1;
    ctx.globalCompositeOperation = 'lighter';
    const far = 1.6, rf = st.tip / 2 + (st.d + far) * SPREAD;
    const bg = ctx.createLinearGradient(0, ty, 0, Y(far)); bg.addColorStop(0, `rgba(60,140,255,${(clamp(tipIrr / 1800, 0.2, 1) * 0.6 * flick).toFixed(3)})`); bg.addColorStop(st.d / (st.d + far) || 0.001, `rgba(60,140,255,${(glow * 0.6 * flick).toFixed(3)})`); bg.addColorStop(1, 'rgba(60,140,255,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(tl, ty); ctx.lineTo(tr, ty); ctx.lineTo(X(st.off + rf), Y(far)); ctx.lineTo(X(st.off - rf), Y(far)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(150,200,255,${(0.5 * glow * flick).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(X(st.off), y0, r * S, S * 0.28, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // the light guide: a rod that comes down from the upper right and ends in a flat face
    const lw = st.tip * S, gx = X(st.off);
    ctx.lineJoin = 'round';
    for (let pass = 0; pass < 3; pass++) {
      ctx.beginPath(); ctx.moveTo(gx, ty); ctx.lineTo(gx, ty - 3.2 * S); ctx.quadraticCurveTo(gx, ty - 7.5 * S, gx + 5.5 * S, ty - 10 * S); ctx.lineTo(gx + 22 * S, ty - 17.5 * S);
      ctx.lineWidth = pass === 0 ? lw + 7 : pass === 1 ? lw : lw * 0.22; ctx.strokeStyle = pass === 0 ? '#000' : pass === 1 ? '#2b303a' : 'rgba(255,255,255,.13)'; ctx.stroke();
    }
    ctx.fillStyle = '#FF8C28'; ctx.fillRect(tl, ty - 0.55 * S, lw, 0.34 * S);
    ctx.fillStyle = on ? '#dcebff' : '#9fc4ff'; ctx.fillRect(tl, ty - 0.16 * S, lw, 0.16 * S);
    ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.moveTo(tl - 2, ty); ctx.lineTo(tr + 2, ty); ctx.stroke();
    // how far away it is
    const mx = X(Math.min(st.off + Math.max(st.tip / 2, r) + 1.3, 15));
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mx - 9, ty); ctx.lineTo(mx + 9, ty); ctx.moveTo(mx - 9, y0); ctx.lineTo(mx + 9, y0); ctx.moveTo(mx, ty); ctx.lineTo(mx, y0); ctx.stroke();
    ctx.font = '700 24px Arial, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(st.d.toFixed(1) + ' mm', mx + 16, (ty + y0) / 2);
    // the clock while it cures
    if (st.total) {
      const done = st.total - st.cure, px = F.whole ? 118 : 76, py = F.whole ? 215 : 70;
      ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.arc(px, py, 38, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#6fb0ff'; ctx.beginPath(); ctx.arc(px, py, 38, -Math.PI / 2, -Math.PI / 2 + TAU * (done / st.total)); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '700 26px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(Math.floor(done) + ' s', px, py + 1);
    }
    // seen from above: the spot against the filling
    const VW = 18, vs = hh * 0.0148, vx = F.whole ? 64 : w - VW * vs - 26, vy = F.whole ? hh * 0.3 : hh - VW * vs - 26, mid = (VW / 2) * vs; // wide enough for the widest spot
    ctx.fillStyle = 'rgba(11,13,18,.82)'; ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2; if (!F.whole) { ctx.beginPath(); ctx.roundRect(vx - 14, vy - 44, VW * vs + 28, VW * vs + 58, 16); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '700 20px Arial, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('From above', vx + (F.whole ? 4 * vs : -2), vy + (F.whole ? vs : -22));
    ctx.save(); ctx.beginPath(); ctx.rect(vx - 12, vy - 10, VW * vs + 24, VW * vs + 22); ctx.clip();
    ctx.fillStyle = '#F6F1E4'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(vx + mid - 5.3 * vs, vy + mid - 5 * vs, 10.6 * vs, 10 * vs, 3.2 * vs); ctx.fill(); ctx.stroke();
    ctx.fillStyle = minDeep >= LAYER ? '#FBF7EA' : '#C9A85A'; ctx.beginPath(); ctx.roundRect(vx + mid - HALF * vs, vy + mid - 2 * vs, 2 * HALF * vs, 4 * vs, 1.2 * vs); ctx.fill(); ctx.stroke();
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(70,150,255,${(0.35 + 0.5 * glow).toFixed(3)})`; ctx.beginPath(); ctx.arc(vx + mid + st.off * vs, vy + mid, r * vs, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#6fb0ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(vx + mid + st.off * vs, vy + mid, r * vs, 0, TAU); ctx.stroke();
    ctx.restore();
    // the numbers
    const bigText = Math.round(irr / 10) * 10 + '<small>mW/cm²</small>';
    if (bigText !== lastBig) { lastBig = bigText; big.innerHTML = bigText; }
    fill.style.transform = `scaleX(${clamp(irr / tipIrr, 0, 1).toFixed(3)})`;
    const covers = st.off - r <= -HALF && st.off + r >= HALF;
    let html = `Spot: <b>${(2 * r).toFixed(1)} mm</b> wide. Filling: 6.5 mm.<br>` + (covers ? 'It covers the whole filling.' : '<b>It misses part of the filling.</b>') + '<br>';
    const sum = st.dose.reduce((a, b) => a + b, 0);
    if (sum > 0) {
      html += `Set <b>${midDeep.toFixed(1)} mm</b> deep in the middle, of 2.0.<br>`;
      html += minDeep >= LAYER ? '<span class="tag">The whole layer is set</span>' : edgeDeep < LAYER && midDeep >= LAYER ? '<span class="tag warn">The edges are still soft</span>' : '<span class="tag warn">The bottom is still soft</span>';
    } else html += `A full dose here takes about <b>${Math.max(1, Math.round((NEED * Math.exp(MU * LAYER)) / (irr / 1000)))} s</b>.`;
    if (html !== lastRead) { lastRead = html; read.innerHTML = html; }
    const s2 = `${Math.round((irr / tipIrr) * 100)}% of the ${Math.round(tipIrr / 10) * 10} mW/cm² at the tip`;
    if (sub.textContent !== s2) sub.textContent = s2;
  };
  return F;
}

// Labs with a file of their own, fetched the first time a slide asks for one.
const later = (load, steps) => (root) => { // (`steps`: the deck's keys move it, see deck.js)
  let on = true, lab = null, to = null; const box = h('div', root.classList.contains('whole') ? 'lab whole' : 'lab'); box.style.cssText = 'inset:0'; root.append(box);
  if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }
  load().then((make) => { if (on) { lab = make(box); if (to) lab.step(...to); } }).catch((e) => { console.error(e); box.textContent = 'This lab did not load: ' + e.message; });
  return { get lab() { return lab; }, step: steps && ((...a) => { if (lab) lab.step(...a); else to = a; }), destroy() { on = false; if (lab) lab.destroy(); root.innerHTML = ''; } };
};
const LABS = {
  refraction, curing,
  xray: later(() => import('./xray.js').then((m) => (r) => m.mountXray(r, 'angle'))),
  slob: later(() => import('./xray.js').then((m) => (r) => m.mountXray(r, 'slob'))),
  dive: later(() => import('./dive.js').then((m) => m.mountDive), true),
  pan: later(() => import('./pan.js').then((m) => m.mountPan)),
};
export const slow = (name) => ['xray', 'slob', 'dive', 'pan'].includes(name); // worth making ready before its slide comes up (deck.js, `ahead`)
export function mountLab(root, name) {
  const make = LABS[name];
  if (!make) { root.textContent = 'There is no lab called "' + name + '".'; return { destroy() { root.textContent = ''; } }; }
  dress(root); return make(root);
}
// What every lab shares: its sliders show how far along they are, and its buttons and sliders can be heard.
function dress(root) {
  const lit = () => { if (!root.isConnected) return; requestAnimationFrame(lit); for (const i of root.querySelectorAll('input[type=range]')) { const p = ((i.value - i.min) / (i.max - i.min)).toFixed(4); if (i._p !== p) { i._p = p; i.style.setProperty('--p', p); } } }; requestAnimationFrame(lit);
  root.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('button')) sfx.tap(); }, true);
  root.addEventListener('input', (e) => { const i = e.target; if (i.type !== 'range') return; const n = Math.round(((i.value - i.min) / (i.max - i.min)) * 40); if (n !== i._n) { i._n = n; sfx.notch(); } }, true);
}
