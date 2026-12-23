// "Into the tooth" (`::lab dive`, mounted by labs.js): one long fall from a whole molar to the atoms its enamel is made of,
// forty million times smaller, with the scale running down the side. It goes one stop at a time, on the keys that turn the slides.
// It opens on the very picture the title slide shows: a glowing stripe crosses the screen, slices the tooth, wipes the title off ahead of it
// and draws the new words on behind it, and then the tooth glides to the middle.
// What you fall through is a set of pictures made in Blender (tools/dive/), every one a small piece of the one before, seen
// from the same side in the same light. This file lays them inside each other to their true sizes and moves the view.
// The tooth began as BodyParts3D's (c) DBCLS, CC BY 4.0, with the grooves carved deeper. Sizes: rods about 5 micrometres,
// tubules 1 to 3, collagen banded every 67 nanometres, atoms where they sit in a real crystal of hydroxyapatite.
import * as THREE from 'three';
import { sfx } from './sfx.js';

const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const CSS = `
.dive { position: absolute; inset: 0; border-radius: 26px; overflow: hidden; background: #040509; box-shadow: 0 0 0 3px #111; color: #fff; }
.dive canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.dive::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse 1250px 480px at 0 100%, rgba(0,0,0,.78), transparent 75%), linear-gradient(270deg, rgba(0,0,0,.62), transparent 420px); }
.dive .d-name, .dive .d-tape, .dive .d-rule, .dive .d-made { z-index: 1; }
.dive .d-name { position: absolute; left: 34px; bottom: 40px; max-width: 900px; font-size: 29px; line-height: 1.3; text-shadow: 0 2px 14px rgba(0,0,0,.8); transition: opacity .3s; }
.dive .d-name.off { opacity: 0; } .dive .d-name b { display: block; font-size: 72px; line-height: 1.05; margin-bottom: 8px; letter-spacing: -.02em; } .dive .d-name i { display: inline-block; width: 17px; height: 17px; border-radius: 50%; margin: 0 8px 0 20px; vertical-align: -1px; } .dive .d-name i:first-of-type { margin-left: 0; }
.dive .d-tape { position: absolute; right: 0; top: 0; bottom: 0; width: 420px; overflow: hidden; font-variant-numeric: tabular-nums; -webkit-mask: linear-gradient(transparent 15%, #000 27%, #000 74%, transparent 88%); mask: linear-gradient(transparent 15%, #000 27%, #000 74%, transparent 88%); }
.dive .d-tape canvas { position: absolute; inset: 0; }
.dive .d-now { position: absolute; z-index: 2; right: 34px; top: 34px; text-align: right; font-variant-numeric: tabular-nums; text-shadow: 0 2px 14px rgba(0,0,0,.8); font-size: 21px; color: rgba(255,255,255,.72); } .dive .d-now b { display: block; font-size: 60px; line-height: 1.05; color: #fff; letter-spacing: -.02em; }
.dive .d-rule { position: absolute; left: 34px; top: 130px; height: 15px; border: 3px solid #fff; border-top: 0; filter: drop-shadow(0 1px 5px rgba(0,0,0,.8)); } .dive .d-rule span { position: absolute; left: 0; top: 22px; white-space: nowrap; font-size: 27px; font-weight: 700; }
.d-blade { position: absolute; z-index: 6; left: 0; top: 0; width: 0; height: 100%; pointer-events: none; } .d-blade::before { content: ''; position: absolute; top: -8%; bottom: -8%; left: -170px; width: 340px; background: linear-gradient(90deg, transparent, rgba(255,120,30,.10) 25%, rgba(255,140,40,.5) 46%, rgba(255,190,110,.8) 50%, rgba(255,140,40,.5) 54%, rgba(255,120,30,.10) 75%, transparent); mix-blend-mode: screen; } .d-blade::after { content: ''; position: absolute; top: -8%; bottom: -8%; left: -5px; width: 10px; background: #fff3e0; box-shadow: 0 0 14px 5px #ff9b3d, 0 0 60px 16px rgba(255,120,30,.8); }
.dive .d-made { position: absolute; right: 24px; bottom: 8px; font-size: 13px; color: rgba(255,255,255,.4); }
.whole .dive { border-radius: 0; box-shadow: none; } .whole .d-name { left: 80px; bottom: 74px; } .whole .d-made { bottom: 16px; right: 80px; } .whole .d-now { right: 80px; top: 54px; } .whole .d-rule { left: 80px; top: 176px; } .whole .d-tape { right: 46px; }
`;
const dot = (c, t) => `<i style="background:${c}"></i>${t}`;
// The way down: where on it, how wide the view is (nanometres), and the picture it is centred on.
const mm = 1e6, um = 1e3, WAY = [
  [0, 31 * mm, 'cover'], [2, 35 * mm, 'cut52'], [3.4, 19 * mm, 'cut20'], [4.6, 5.5 * mm, 'cut9'], [5.8, 1.5 * mm, 'w1100'], [7, 330 * um, 'w230'], [8.3, 98 * um, 'w110'], [9.5, 40 * um, 'rod50'], [10.7, 16 * um, 'rod22'],
  [12.2, 62 * um, 'w110'], [13.5, 34 * um, 'tub50'], [15, 12.5 * um, 'tub22'], [16.6, 3.1 * um, 'col4'], [18.2, 900, 'col1'], [19.7, 250, 'n160'], [20.9, 125, 'n160'], [22.3, 28, 'n30'], [23.6, 9, 'n13'], [25.2, 2, 'n26']];
// Where it rests, and the words there. Each press goes on to the next (deck.js knows how many there are).
const STOPS = [[2, 'Cut it open', 'White enamel, yellow dentin, and the living pulp.'], [7, 'Where two tissues meet', 'Enamel above the line. Dentin below it.'], [10.7, 'Enamel rods', 'Rods of mineral about 5 micrometres across, locked together. This band is cut straight across.'], [15, 'Dentin tubules', 'Channels of fluid that run from the pulp to the enamel. This is how cold reaches the nerve.'],
  [18.2, 'Collagen', 'Ropes of protein between the tubules, banded every 67 nanometres.'], [20.9, 'Mineral on the rope', 'Thin plates of crystal stiffen every strand.'], [25.2, 'Hydroxyapatite', `${dot('#5fd08c', 'Calcium')}${dot('#ffa02e', 'Phosphorus')}${dot('#f0463c', 'Oxygen')}<br>These are the atoms acid takes away.`]];
const THINGS = [[24.3e6, 'A quarter'], [6e6, 'A grain of rice'], [1.2e6, 'A pinhead'], [3e5, 'A grain of salt'], [7e4, 'A hair'], [7.5e3, 'A red blood cell'], [700, 'A cavity germ'], [100, 'A flu virus'], [2, 'DNA, across'], [0.28, 'A water molecule']];
const size = (v, n = 2) => { const [d, u] = v >= 1e7 ? [1e7, 'cm'] : v >= 1e6 ? [1e6, 'mm'] : v >= 1e3 ? [1e3, 'µm'] : [1, 'nm'], x = v / d; return `${x >= 100 ? Math.round(x) : Number(x.toPrecision(n))} ${u}`; };
const many = (x) => (x < 1.5 ? '' : x < 1e3 ? `, ${Number(x.toPrecision(2))} times closer` : x < 1e6 ? `, ${Number(x.toPrecision(2)).toLocaleString('en-US')} times closer` : `, ${Number((x / 1e6).toPrecision(2))} million times closer`);
const VERT = 'varying vec2 p; void main() { p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }';
let styled = false;

export function mountDive(root) {
  if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }
  root.innerHTML = ''; const box = h('div', 'dive'), name = h('div', 'd-name off'), tape = h('div', 'd-tape'), ink = h('canvas'), now = h('div', 'd-now', '<b></b><span></span>'), rule = h('div', 'd-rule', '<span></span>'); root.append(box); tape.append(ink);
  const R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); R.autoClear = false; R.outputColorSpace = THREE.LinearSRGBColorSpace; box.append(R.domElement, tape, now, rule, name, h('div', 'd-made', 'Tooth: after BodyParts3D © DBCLS, CC BY 4.0'));
  let alive = true, raf = 0, at = 0, go = STOPS[0][0], pace = 0, swipe = 0, W = 0, H = 0, px = 1, frames = 0;
  const END = WAY[WAY.length - 1][0], AT = {}, pics = [], tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))), scene = new THREE.Scene(), cam = new THREE.Camera(); tri.frustumCulled = false; scene.add(tri);
  const V2 = () => ({ value: new THREE.Vector2() });

  // One picture laid where it belongs. Its edges are feathered into the wider one under it, and the slice keeps the whole tooth and the cut one apart.
  const lay = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, uniforms: { map: { value: null }, mid: V2(), k: V2(), a: { value: 1 }, cut: { value: 0 }, side: { value: 0 }, soft: { value: 0.16 }, turn: { value: 0 }, asp: { value: 1.78 } }, vertexShader: VERT, fragmentShader: `
    uniform sampler2D map; uniform vec2 mid, k; uniform float a, cut, side, soft, turn, asp; varying vec2 p;
    void main() {
      vec2 q = vec2(p.x, p.y / asp); q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q; vec2 u = q * k + mid; // (half a picture's width is 1)
      vec2 e = vec2(1. - abs(u.x), 1. - abs(u.y * 16. / 9.)); float m = smoothstep(0., soft, e.x) * smoothstep(0., soft * 1.4, e.y); if (m <= 0.) discard;
      float s = p.x + p.y * .16, g = smoothstep(-.004, .004, cut * 2.6 - 1.3 - s); if (side > .5) m *= g; else if (side < -.5) m *= 1. - g;
      gl_FragColor = vec4(texture2D(map, vec2(u.x, u.y * 16. / 9.) * .5 + .5).rgb, m * a);
    }` });
  // Then the air between: speed smears the edges, dust goes past, the blade shines, and a little grain.
  const air = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { map: { value: null }, t: { value: 0 }, v: { value: 0 }, z: { value: 0 }, cut: { value: 0 }, asp: { value: 1.78 }, tint: { value: new THREE.Vector3(1, 1, 1) } }, vertexShader: VERT, fragmentShader: `
    uniform sampler2D map; uniform float t, v, z, cut, asp; uniform vec3 tint; varying vec2 p;
    float hash(vec3 q) { q = fract(q * .1031); q += dot(q, q.zyx + 31.32); return fract((q.x + q.y) * q.z); }
    void main() {
      vec2 c = p * .5 + .5; float r = length(vec2(p.x, p.y / asp)), sp = clamp(abs(v), 0., 1.6), j = hash(vec3(gl_FragCoord.xy, fract(t) * 91.)); vec3 o = vec3(0.); float n = 0.;
      float len = (.004 + .055 * sp) * r * r;
      for (int i = 0; i < 12; i++) { float f = (float(i) + j) / 12.; vec2 q = c - p * .5 * len * f; float ab = .0016 * r * r * (1. + 2. * sp); o += vec3(texture2D(map, q + p * ab).r, texture2D(map, q).g, texture2D(map, q - p * ab).b); n += 1.; } o /= n;
      vec3 b = vec3(0.); for (int i = 0; i < 8; i++) { float a = float(i) * .785 + j * .8; b += max(texture2D(map, c + vec2(cos(a), sin(a) * asp) * (.006 + .016 * fract(float(i) * .618 + j)), 3.).rgb - .62, 0.); } o += b / 8. * .55;
      vec3 dust = vec3(0.); for (int i = 0; i < 4; i++) { float f = fract(z * .55 + float(i) * .25), id = floor(z * .55 + float(i) * .25) * 4. + float(i); vec2 q = vec2(p.x, p.y / asp) * (9. * exp2(-3.2 * f)) + vec2(sin(t * .13 + float(i)), cos(t * .11 + float(i) * 2.)) * .25 + id * 7.31, g = floor(q); vec2 w = vec2(hash(vec3(g, id)), hash(vec3(g, id + 5.))); float s = .018 + .05 * f * hash(vec3(g, id + 9.)), dd = length(fract(q) - .2 - .6 * w); float on = step(.80, hash(vec3(g, id + 3.))); dust += on * smoothstep(s, s * .45, dd) * sin(3.1416 * f) * (.10 + .10 * hash(vec3(g, id + 2.))); }
      o += dust * tint;
      float s = p.x + p.y * .16, x = cut * 2.6 - 1.3 - s, live = smoothstep(0., .03, cut) * smoothstep(1., .97, cut); float lum = dot(o, vec3(.33)); o += live * (vec3(1., .55, .18) * exp(-abs(x) * 260.) * 1.6 + vec3(1., .34, .06) * exp(-abs(x) * 22.) * (.06 + .75 * lum));
      o *= 1. - .55 * smoothstep(.55, 1.25, r); o += (j - .5) * .022; gl_FragColor = vec4(o, 1.);
    }` });
  const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });

  // The pictures: all fetched at once, but only those near the view are held on the graphics card.
  fetch('/assets/dive/dive.json').then((r) => r.json()).then((all) => {
    if (!alive) return; for (const [n, [w, x, y]] of Object.entries(all)) { AT[n] = [w, x, y]; pics.push({ n, w, x, y, side: /^(whole|cover$)/.test(n) ? -1 : /^c(ut|overC)/.test(n) ? 1 : 0, blob: null, tex: null }); } pics.sort((a, b) => b.w - a.w || a.side - b.side);
    (async () => { for (const p of pics) { if (!alive) return; try { p.blob = await (await fetch(`/assets/dive/${p.n}.webp`)).blob(); } catch (e) { console.error(e); } } })();
  }).catch((e) => console.error(e));
  const hold = (w, x, y) => { let busy = pics.some((p) => p.asked); for (const p of pics) { const r = Math.log2(p.w / w), near = r > -3.2 && r < 3.6 && Math.hypot(p.x - x, p.y - y) < 1.6 * (p.w + w); if (!near && p.tex && (r < -4 || r > 4.4 || Math.hypot(p.x - x, p.y - y) > 2.4 * (p.w + w))) { p.tex.dispose(); p.tex.image.close(); p.tex = null; }
    if (near && !p.tex && p.blob && !p.asked && !busy) { busy = p.asked = true; createImageBitmap(p.blob, { imageOrientation: 'flipY' }).then((im) => { p.asked = false; if (!alive) { im.close(); return; } const t = new THREE.Texture(im); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; R.initTexture(t); p.tex = t; }).catch((e) => { p.asked = false; p.blob = null; console.error(e); }); } } };

  // Where the view is at a given second. The width falls smoothly through the stops; between two of them the middle moves so that the next picture comes straight at you.
  const K = WAY.map((k) => Math.log(k[1])), G = WAY.map((k, i) => { if (!i || i === WAY.length - 1) return 0; const a = (K[i] - K[i - 1]) / (k[0] - WAY[i - 1][0]), b = (K[i + 1] - K[i]) / (WAY[i + 1][0] - k[0]); return a * b <= 0 ? 0 : 2 / (1 / a + 1 / b); });
  const view = (s) => {
    let i = 0; while (i < WAY.length - 2 && s > WAY[i + 1][0]) i++; const A = WAY[i], B = WAY[i + 1], L = B[0] - A[0], u = clamp((s - A[0]) / L, 0, 1), u2 = u * u, u3 = u2 * u, z = (2 * u3 - 3 * u2 + 1) * K[i] + (u3 - 2 * u2 + u) * L * G[i] + (3 * u2 - 2 * u3) * K[i + 1] + (u3 - u2) * L * G[i + 1], w = Math.exp(z);
    const a = AT[A[2]], b = AT[B[2]], r = A[1] / B[1], f = r > 1.2 || r < 0.83 ? clamp((A[1] - w) / (A[1] - B[1]), 0, 1) : smooth(0, 1, u); return [w, mix(a[1], b[1], f), mix(a[2], b[2], f)];
  };

  // The ruler down the side: every length from a centimetre to an atom, sliding past a mark that stands at a tenth of the view's width.
  const c2 = ink.getContext('2d'), DEC = 210, UNIT = (e) => (e >= 7 ? `${10 ** (e - 7)} cm` : e >= 6 ? `${10 ** (e - 6)} mm` : e >= 3 ? `${10 ** (e - 3)} µm` : e >= 0 ? `${10 ** e} nm` : '0.1 nm');
  const drawTape = (w) => {
    const cw = tape.clientWidth, ch = tape.clientHeight; if (!cw) return; if (ink.width !== Math.round(cw * px) || ink.height !== Math.round(ch * px)) { ink.width = Math.round(cw * px); ink.height = Math.round(ch * px); ink.style.width = cw + 'px'; ink.style.height = ch + 'px'; }
    c2.setTransform(px, 0, 0, px, 0, 0); c2.clearRect(0, 0, cw, ch); const e0 = Math.log10(w / 10), my = ch * 0.48, x0 = cw - 34, Y = (e) => my + (e0 - e) * DEC; c2.fillStyle = '#fff'; c2.textBaseline = 'middle'; c2.textAlign = 'right'; const font = getComputedStyle(box).fontFamily;
    for (let e = Math.ceil(e0 + 3); e >= e0 - 3; e--) { if (e > 7 || e < -1) continue; const y = Y(e); c2.globalAlpha = 1; c2.fillRect(x0 - 44, y - 1.5, 44, 3); c2.font = `700 25px ${font}`; c2.fillText(UNIT(e), x0 - 58, y); if (e > -1) for (let k = 2; k < 10; k++) { c2.globalAlpha = 0.45; const l = k === 5 ? 28 : 16; c2.fillRect(x0 - l, Y(e - 1 + Math.log10(k)) - 1, l, 2); } }
    c2.font = `500 20px ${font}`; for (const [v, t] of THINGS) { const y = Y(Math.log10(v)); if (y < 0 || y > ch) continue; const k = 1 - clamp(Math.abs(y - my) / 330, 0, 1); c2.globalAlpha = 0.25 + 0.7 * k; const near = Math.abs(Math.log10(v) - Math.round(Math.log10(v))) * DEC < 24; c2.fillStyle = '#ffc27a'; c2.beginPath(); c2.arc(x0 - 8, y, 5, 0, 7); c2.fill(); c2.fillText(t, x0 - (near ? 158 : 58), y); c2.fillStyle = '#fff'; }
    c2.globalAlpha = 1; c2.fillStyle = '#ff9b3d'; c2.beginPath(); c2.moveTo(x0 + 6, my); c2.lineTo(x0 + 26, my - 11); c2.lineTo(x0 + 26, my + 11); c2.fill(); c2.fillRect(x0 - 44, my - 1.5, 50, 3);
  };

  let low = null, wind = null, was = null, shown = -1, begun = false, d = 0, secs = 0;
  const hush = () => { if (low) { low.stop(); low = null; } if (wind) { wind.stop(); wind = null; } };
  // The stripe. Ahead of it the title still stands; behind it are the cut tooth, the slide's title and the scale, each sliding in as it is uncovered.
  let ghost = null, blade = null, parts = null, live = false; const front = () => (swipe >= 1 ? 1 : 0.5 * swipe + 0.5 * smooth(0, 1, swipe)), all = () => { let up = root; while (up && !up.classList.contains('inner')) up = up.parentElement; return up; };
  const wiped = () => { live = false; if (ghost) ghost.remove(); if (blade) blade.remove(); ghost = blade = null; if (parts) for (const p of parts) { p.e.style.clipPath = p.e.style.transform = ''; } parts = null; };
  const wipe = () => {
    if (swipe >= 1) { wiped(); return; } const up = all(); if (!up) return;
    if (!live) { live = true; ghost = up.querySelector('.cv-going'); blade = h('div', 'd-blade'); up.append(blade); const o = box.getBoundingClientRect(), k = o.width / W; parts = [...[...up.children].filter((e) => !e.contains(root) && e !== ghost && e !== blade), tape, now, rule, name].map((e) => { const r = e.getBoundingClientRect(); return { e, x: (r.left - o.left) / k, y: (r.top - o.top) / k, h: r.height / k }; }); }
    const c = front() * 2.6 - 1.3, X = (y) => (c - 0.16 * (1 - (2 * y) / H) + 1) * W / 2;
    if (ghost) ghost.style.clipPath = `polygon(${X(0)}px 0, 200% 0, 200% 100%, ${X(H)}px 100%)`;
    blade.style.transform = `translateX(${X(H / 2)}px) rotate(${-Math.atan2(X(H) - X(0), H)}rad)`;
    for (const p of parts) { const s = -90 * (1 - smooth(0, 0.42 * W, X(p.y + p.h / 2) - p.x)), l = -p.x - 400; p.e.style.transform = `translateX(${s}px)`; p.e.style.clipPath = `polygon(${l}px -200px, ${X(p.y - 200) - p.x - s}px -200px, ${X(p.y + p.h + 200) - p.x - s}px ${p.h + 200}px, ${l}px ${p.h + 200}px)`; }
  };
  const fit = () => { const w = box.clientWidth, hh = box.clientHeight; if (!w || !hh) return; W = w; H = hh; px = clamp((box.getBoundingClientRect().width / w) * (devicePixelRatio || 1), 1, 2); R.setPixelRatio(px); R.setSize(w, hh, false); rt.setSize(Math.round(w * px), Math.round(hh * px)); lay.uniforms.asp.value = air.uniforms.asp.value = w / hh; frames = 0; };
  const ro = new ResizeObserver(fit); ro.observe(box); fit(); let last = 0;
  const tick = (ms) => {
    if (!alive) return; raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (ms - last) / 1000 || 0.016), t = ms / 1000; last = ms; if (!W) { fit(); return; } if (!AT.coverC) return;
    const warming = root.closest('.warming'); if (warming && frames > 30) return;
    if (!warming && !begun && frames > 1 && pics.every((p) => p.tex || !/^cover/.test(p.n))) { begun = true; if (swipe < 1) sfx.glint(0.2); }
    if (begun && swipe < 1) swipe = Math.min(1, swipe + dt / 1.3); if (!warming && (live || swipe < 1)) wipe();
    if (swipe >= 1 && at !== go) { // off gently, along, and gently in; another press on the way only moves the end of it
      const left = go - at, top = Math.sign(left) * Math.min(2.5, Math.sqrt(4 * Math.abs(left)) + 0.02); pace += clamp(top - pace, -6 * dt, 6 * dt); if (Math.abs(top) < Math.abs(pace) && top * pace > 0) pace = top; at = clamp(at + pace * dt, 0, END); if (Math.abs(go - at) < 0.004 || (go - at) * left < 0) { at = go; pace = 0; } }
    secs = at; d = at / END; let [w, x, y] = view(secs); const z = Math.log2(w); if (was == null) was = z; const v = clamp((was - z) / dt, -8, 8); was = z; air.uniforms.v.value += (v / 2.2 - air.uniforms.v.value) * (1 - Math.exp(-dt * 5)); const sp = Math.abs(air.uniforms.v.value);
    hold(w, x, y); x += w * 0.006 * Math.sin(t * 0.37); y += w * 0.005 * Math.sin(t * 0.29 + 1); const turn = 0.010 * Math.sin(t * 0.19) * smooth(2, 12, secs), cut = front(), L = lay.uniforms;
    // from the widest picture to the narrowest, each fading in as it grows
    R.setRenderTarget(rt); R.setClearColor(0x040509, 1); R.clear(); tri.material = lay; let some = 0; L.turn.value = turn; L.cut.value = cut;
    for (const p of pics) { if (!p.tex) continue; if ((p.side < 0 && cut >= 1) || (p.side >= 0 && cut <= 0)) continue; const k = w / p.w, a = smooth(3.0, 1.5, k); if (a <= 0 || Math.abs(p.x - x) > (p.w + w) / 2 || Math.abs(p.y - y) > (p.w + w) / 3) continue;
      if (k < 0.09) continue; L.map.value = p.tex; L.a.value = a; L.k.value.set(k, k); L.mid.value.set((x - p.x) / (p.w / 2), (y - p.y) / (p.w / 2)); L.side.value = p.side < 0 ? -1 : 1; L.soft.value = p.w > 4e7 ? 0.1 : 0.3; lay.uniformsNeedUpdate = true; R.render(scene, cam); some++; }
    if (some && ++frames === 1) root.dataset.ready = '1';
    R.setRenderTarget(null); tri.material = air; const A = air.uniforms; A.map.value = rt.texture; A.t.value = t % 1000; A.z.value = -z; A.cut.value = cut; const warm = smooth(200, 60, w) * 0.5; A.tint.value.set(1, 0.9 - warm * 0.2, 0.78 + (w > 12e3 && w < 9e5 ? 0.2 : 0)); R.render(scene, cam);
    if (warming) return;
    // the words, the ruler and the bar
    const n = at <= STOPS[0][0] ? 0 : STOPS.reduce((a, q, k) => (Math.abs(q[0] - at) < Math.abs(STOPS[a][0] - at) ? k : a), 0), on = at <= STOPS[0][0] || Math.abs(STOPS[n][0] - at) < 1.1;
    if (n !== shown) { if (n > shown && shown >= 0) sfx.drop(n / STOPS.length); shown = n; name.innerHTML = `<b>${STOPS[n][1]}</b>${STOPS[n][2]}`; } name.classList.toggle('off', !on);
    now.firstChild.textContent = size(w); now.lastChild.textContent = `across the screen${many(44e6 / w)}`; const nice = (q) => { const e = 10 ** Math.floor(Math.log10(q)), m = q / e; return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * e; }, b = nice(w * 0.2); rule.style.width = `${(b / w) * W}px`; rule.firstChild.textContent = size(b); drawTape(w);
    if (sp > 0.02 && !low) { low = sfx.hum('sine', 260); wind = sfx.gale(); } if (low && !low.alive()) { low = wind = null; } if (low) low.set(0.055 * Math.min(1, sp), 46 + 30 * sp + 26 * d); if (wind) wind.set(0.42 * Math.min(1, sp)); if (sp < 0.004 && low) hush();
  };
  raf = requestAnimationFrame(tick);
  // `step` is how the deck moves it: on to stop n, or straight there if it arrives from the slide after.
  return { step: (n, now) => { go = STOPS[clamp(n, 0, STOPS.length - 1)][0]; if (now && n > 0) { at = go; pace = 0; swipe = 1; was = null; } }, go: (v) => { begun = true; swipe = 1; at = go = v; pace = 0; was = null; }, get at() { return [at, go, swipe, view(at)]; }, destroy() { alive = false; cancelAnimationFrame(raf); hush(); ro.disconnect(); wiped(); for (const p of pics) if (p.tex) { p.tex.dispose(); p.tex.image.close(); } tri.geometry.dispose(); lay.dispose(); air.dispose(); rt.dispose(); R.dispose(); R.forceContextLoss(); root.innerHTML = ''; } };
}
