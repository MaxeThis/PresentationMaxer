// Two X-ray labs on one live X-ray (`::lab xray` and `::lab slob`, mounted by labs.js).
// The film is not a picture. It is worked out afresh each time the tube moves: a ray goes from the tube's focal spot
// to every point of the sensor, through a block of real tooth and bone shapes (web/assets/xray/quadrant.vol, 0.2 mm
// a step), and the more it is stopped on the way the whiter the film. So foreshortening, elongation, overlap and
// "same lingual, opposite buccal" are not drawn. They happen.
// The shapes are BodyParts3D (c) The Database Center for Life Science, CC BY 4.0: an anatomy model, not a patient.
// The frame, in millimetres: +x distal, +y up (these are upper teeth, so up is toward the roots), +z buccal.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tubeHead } from './tubehead.js';
import { sfx } from './sfx.js';

const DEG = Math.PI / 180, DIR = '/assets/xray/';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const FILM = [42, 31.5];            // the sensor, mm
const FAR = 300;                    // focal spot to tooth, mm
const LEAN = 12;                    // how far the tooth's own long axis leans from upright, degrees
const OR = '#FF8C28', BL = '#39B6FF';
const CSS = `
.lab.xr { gap: 26px; }
.xr .lab-stage canvas { cursor: default; }
.xr .xr-side { flex: 0 0 660px; display: flex; flex-direction: column; gap: 14px; font-size: 23px; line-height: 1.25; }
.xr .xr-film { position: relative; height: 495px; border-radius: 22px; overflow: hidden; background: #000; box-shadow: 0 0 0 3px #111; }
.xr .xr-film canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.xr .xr-tag { position: absolute; left: 16px; top: 14px; padding: 6px 15px; border-radius: 99px; background: rgba(0,0,0,.66); color: #fff; font-weight: 700; font-size: 24px; }
.xr .xr-tag.bad { background: #F57518; color: #111; }
.xr .xr-tag.good { background: #1f9d55; }
.xr .xr-ends { position: absolute; left: 16px; right: 16px; bottom: 10px; display: flex; justify-content: space-between; color: rgba(255,255,255,.62); font-size: 18px; font-weight: 700; pointer-events: none; }
.xr .xr-views { position: absolute; left: 18px; bottom: 16px; display: flex; gap: 8px; }
.xr .xr-views button { font-size: 18px; padding: 7px 12px; border-width: 2px; }
.xr .xr-hint { position: absolute; left: 20px; top: 16px; color: rgba(255,255,255,.7); font-size: 20px; font-weight: 700; pointer-events: none; transition: opacity .5s; }
.xr .xr-dials { display: flex; gap: 22px; }
.xr .xr-dials label { flex: 1; font-weight: 700; font-size: 20px; }
.xr .xr-dials input { margin: 4px 0 0 !important; }
.xr .xr-say { min-height: 58px; }
.whole.xr .xr-side { position: absolute; z-index: 1; inset: 0; pointer-events: none; }
.whole.xr .xr-film { position: absolute; right: 0; top: 0; bottom: 120px; height: auto; width: 57%; border-radius: 0; box-shadow: none; background: none; -webkit-mask-image: linear-gradient(90deg, transparent, #000 24%); mask-image: linear-gradient(90deg, transparent, #000 24%); }
.whole.xr .xr-film canvas { object-fit: cover; }
.whole.xr .xr-side::after { content: ''; position: absolute; z-index: 1; left: 0; right: 0; bottom: 0; height: 380px; background: linear-gradient(transparent, rgba(5,7,11,.9) 55%); }
.whole.xr .xr-foot { position: absolute; z-index: 2; left: 80px; right: 80px; bottom: 46px; display: flex; align-items: flex-end; gap: 60px; }
.whole.xr .xr-foot > div { flex: 1; min-width: 0; } .whole.xr .xr-foot > .xr-ctl { flex: 0 0 780px; display: flex; flex-direction: column; gap: 16px; }
.whole.xr .xr-ctl > * { margin: 0; } .whole.xr button, .whole.xr input { pointer-events: auto; }
.whole.xr .xr-tag, .whole.xr .xr-tag.bad, .whole.xr .xr-tag.good { position: static; padding: 0; background: none; font-size: 66px; line-height: 1.1; text-shadow: 0 2px 18px #000; }
.whole.xr .xr-tag.bad { color: #FF8C28; } .whole.xr .xr-tag.good { color: #4ade80; }
.whole.xr .xr-say { font-size: 29px; min-height: 112px; margin-top: 8px; text-shadow: 0 2px 12px #000; } .whole.xr .xr-say b.o { color: #FF8C28 !important; } .whole.xr .xr-say b.b { color: #39B6FF !important; }
.whole.xr .xr-ends { left: 26%; right: 40px; top: 48px; bottom: auto; font-size: 24px; }
.whole.xr .xr-views { left: 80px; top: 170px; bottom: auto; z-index: 3; } .whole.xr .xr-hint { left: 84px; top: 236px; z-index: 3; }
.xr .xr-say b.o { color: #E0610A; } .xr .xr-say b.b { color: #0b78b8; }
`;
let styled = false;

// Read once and kept, so stepping back and forth between the slides does not fetch them again.
let kept = null;
function stuff() {
  return (kept ||= (async () => {
    const info = await fetch(DIR + 'quadrant.json').then((r) => r.json());
    const raw = await fetch(DIR + 'quadrant.vol').then((r) => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const gltf = await new GLTFLoader().loadAsync(DIR + 'quadrant.glb');
    return { info, vol: new Uint8Array(raw), gltf };
  })().catch((e) => { kept = null; throw e; }));
}

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FRAG = `
precision highp float; precision highp sampler3D;
varying vec2 vUv;
uniform sampler3D vol; uniform vec3 size, src, mid, ax, ay; uniform vec2 film; uniform float top, tint, seed;
uniform vec4 pts[${2 * 9}]; uniform int nP; uniform vec4 bead; uniform float files;
out_decl
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
// How far a ray runs inside a thin rod between a and b.
float rod(vec3 o, vec3 d, vec3 a, vec3 b, float r){
  vec3 u = b - a, w = o - a; float B = dot(d, u), C = dot(u, u), D = dot(d, w), E = dot(u, w), den = C - B * B;
  float s = clamp(den > 1e-6 ? (E - B * D) / den : 0.0, 0.0, 1.0); vec3 q = a + u * s; float t = dot(q - o, d);
  float l = length(o + d * t - q); return 2.0 * sqrt(max(r * r - l * l, 0.0)); }
void main(){
  vec3 D = mid + ax * (vUv.x - 0.5) * film.x + ay * (vUv.y - 0.5) * film.y, d = normalize(D - src);
  vec3 inv = 1.0 / d, t0 = (-0.5 * size - src) * inv, t1 = (0.5 * size - src) * inv, lo = min(t0, t1), hi = max(t0, t1);
  float a = max(max(lo.x, lo.y), lo.z), b = min(min(min(hi.x, hi.y), hi.z), length(D - src)), sum = 0.0;
  const int N = 150;
  if (b > a) { float st = (b - a) / float(N), t = a + st * hash(gl_FragCoord.xy);
    for (int i = 0; i < N; i++) { sum += texture(vol, (src + d * t) / size + 0.5).r; t += st; } sum *= st * top; }
  float A = 0.0, B = 0.0; int n = ${9};
  if (files > 0.5) for (int i = 0; i < n - 1; i++) { if (i + 1 < nP) { A = max(A, rod(src, d, pts[i].xyz, pts[i + 1].xyz, pts[i].w)); B = max(B, rod(src, d, pts[n + i].xyz, pts[n + i + 1].xyz, pts[n + i].w)); } }
  float M = 0.0; if (bead.w > 0.0) { vec3 w = bead.xyz - src; float l2 = dot(w, w) - pow(dot(w, d), 2.0); M = 2.0 * sqrt(max(bead.w * bead.w - l2, 0.0)); }
  float path = sum + 1.4 + (A + B + M) * 14.0;
  float I = 1.0 - exp(-path * 0.105); I = clamp((I - 0.13) / 0.72, 0.0, 1.0); I = pow(I, 1.12);
  I += (hash(gl_FragCoord.yx + 3.1) - 0.5) * 0.035;
  vec3 c = vec3(I);
  float ka = smoothstep(0.05, 0.35, A + (bead.x > -900.0 && bead.z > -3.0 ? M : 0.0)), kb = smoothstep(0.05, 0.35, B + (bead.z <= -3.0 ? M : 0.0));
  c = mix(c, vec3(1.0, 0.55, 0.16), ka * tint); c = mix(c, vec3(0.22, 0.71, 1.0), kb * tint * (1.0 - 0.45 * ka));
  outc = vec4(c, 1.0);
}`.replace('out_decl', 'out vec4 outc;');

export function mountXray(root, kind) {
  if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }
  const slob = kind === 'slob', whole = root.classList.contains('whole');
  root.classList.add('xr'); root.innerHTML = '';
  const stage = h('div', 'lab-stage'), side = h('div', 'xr-side'), film = h('div', 'xr-film');
  root.append(stage, side); side.append(film);
  const quiet = (e) => e.stopPropagation(); root.addEventListener('click', quiet);
  let alive = true, raf = 0; const off = [];
  const hint = h('div', 'xr-hint', whole ? '' : 'Drag the tube'); stage.append(hint); { const made = h('div', 'xr-hint', 'BodyParts3D © DBCLS, CC BY 4.0'); made.style.cssText = 'left:auto;right:20px;font-size:14px;opacity:.55;font-weight:400' + (whole ? ';top:auto;bottom:12px' : ''); (whole ? side : stage).append(made); }

  // ---- what is set
  const st = { v: 0, h: 0, sensor: slob ? 'par' : 'tilt', tint: 0, play: 'files', bead: null, said: null, view: slob ? 'top' : 'three' };
  const lean = () => (st.sensor === 'par' ? LEAN : LEAN + 32);              // how far the sensor leans back from upright
  const best = () => (LEAN + lean()) / 2;                                   // the tube angle that shows the tooth at its true length: square to the line half way between tooth and sensor
  st.v = best(); const now = { v: st.v, h: 0, a: lean(), tint: 0 };         // where things are on their way to that

  // ---- the geometry: tube, sensor, and where a point lands on the film
  const g = { src: new THREE.Vector3(), mid: new THREE.Vector3(), ax: new THREE.Vector3(1, 0, 0), ay: new THREE.Vector3(), n: new THREE.Vector3() };
  const AIM = new THREE.Vector3(0, 1, -2.7), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  const land = (p) => { v1.copy(p).sub(g.src); const t = v2.copy(g.mid).sub(g.src).dot(g.n) / v1.dot(g.n); v1.multiplyScalar(t).add(g.src).sub(g.mid); return [v1.dot(g.ax), v1.dot(g.ay)]; }; // mm from the middle of the film
  let ends = null, anchor = null;
  function aim() {
    const cv = Math.cos(now.v * DEG), a = now.a * DEG;
    g.src.set(-Math.sin(now.h * DEG) * cv, Math.sin(now.v * DEG), Math.cos(now.h * DEG) * cv).multiplyScalar(FAR).add(AIM);
    g.ay.set(0, Math.cos(a), -Math.sin(a)); g.n.set(0, Math.sin(a), Math.cos(a));
    g.mid.set(0, -14.5, -11.5).addScaledVector(g.ay, FILM[1] / 2);
    if (!ends) return;
    // Whoever holds the sensor keeps it behind the teeth as the tube moves: the biting edge near its bottom, the tooth in the middle.
    const [x] = land(anchor), [, y] = land(ends[0]);
    g.mid.addScaledVector(g.ax, x).addScaledVector(g.ay, y + FILM[1] / 2 - 2.6);
  }

  // ---- controls
  const tag = h('div', 'xr-tag'); film.append(tag);
  film.append(h('div', 'xr-ends', '<span>◀ Mesial</span><span>Distal ▶</span>'));
  const row = (parent, items, get, set) => {
    const r = h('div', 'lab-row'); parent.append(r);
    const bs = items.map(([v, t]) => { const b = h('button', '', t); b.addEventListener('click', () => { set(v); b.blur(); paint(); }); r.append(b); return [v, b]; });
    const paint = () => { for (const [v, b] of bs) b.classList.toggle('on', get && v === get()); }; paint(); return Object.assign(paint, { el: r });
  };
  const dials = h('div', 'xr-dials'), dial = (name, lo, hi, key) => { const l = h('label', '', `<span></span>`), i = h('input'); i.type = 'range'; i.min = lo; i.max = hi; i.step = 0.5; l.append(i); dials.append(l); i.addEventListener('input', () => { st[key] = now[key] = parseFloat(i.value); touched(); }); i.addEventListener('change', () => i.blur()); return () => { if (document.activeElement !== i) i.value = st[key]; const v = Math.round(now[key]); l.firstChild.textContent = key === 'v' ? `Up and down: ${v}°` : `Side to side: ${Math.abs(v)}°${v > 0 ? ' mesial' : v < 0 ? ' distal' : ''}`; }; };
  const paintV = dial('v', -10, 70, 'v'), paintH = dial('h', -30, 30, 'h');
  const touched = () => { hint.style.opacity = 0; };
  let paintAll = [];
  const say = h('div', 'lab-read xr-say');
  const newBead = () => { const b = Math.random() < 0.5; st.bead = { buccal: b, p: new THREE.Vector3(3.4, 4.2, b ? 5.2 : -8.6) }; st.said = null; st.h = 0; };
  if (!slob) {
    paintAll.push(row(side, [['ok', 'Just right'], ['steep', 'Too steep'], ['flat', 'Too flat'], ['side', 'From the side']], null, (k) => {
      touched(); st.h = k === 'side' ? 24 : 0; st.v = best() + (k === 'steep' ? 27 : k === 'flat' ? -24 : 0);
      if (k === 'steep' || k === 'flat') { if (st.sensor !== 'tilt') { st.sensor = 'tilt'; st.v = best() + (k === 'steep' ? 27 : -24); paintAll.forEach((f) => f()); } }
    }));
    side.append(dials);
    paintAll.push(row(side, [['tilt', 'Sensor tilted by the palate'], ['par', 'Sensor parallel']], () => st.sensor, (k) => { const d = st.v - best(); st.sensor = k; st.v = best() + d; }));
    side.append(say);
  } else {
    paintAll.push(row(side, [['files', 'Two files'], ['bead', 'Mystery bead']], () => st.play, (k) => { st.play = k; st.h = 0; st.tint = 0; st.said = null; if (k === 'bead') newBead(); paintAll.forEach((f) => f()); }));
    side.append(dials);
    const ask = h('div', 'lab-row'); side.append(ask, say);
    const put = (t, fn) => { const b = h('button', '', t); b.addEventListener('click', () => { fn(); b.blur(); paintAll.forEach((f) => f()); }); ask.append(b); return b; };
    const col = put('Show which is which', () => { st.tint = st.tint ? 0 : 1; });
    const buc = put('It is buccal', () => { st.said = true; st.tint = 1; }), lin = put('It is lingual', () => { st.said = false; st.tint = 1; }), more = put('Hide another', () => { newBead(); st.tint = 0; });
    paintAll.push(() => { const b = st.play === 'bead'; col.style.display = b ? 'none' : ''; col.textContent = st.tint ? 'Hide the colours' : 'Show which is which'; buc.style.display = lin.style.display = b && st.said === null ? '' : 'none'; more.style.display = b && st.said !== null ? '' : 'none'; });
  }
  paintAll.forEach((f) => f());
  // On the whole screen the words lie along the bottom: what the film shows on the left, the controls on the right.
  if (whole) { const foot = h('div', 'xr-foot'), left = h('div'), ctl = h('div', 'xr-ctl'); for (const e of [...side.children]) if (e !== film && e !== say) ctl.append(e); left.append(tag, say); foot.append(left, ctl); side.append(foot); }

  // ---- the picture of the room
  const mk = (box) => { const r = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true }); r.outputColorSpace = THREE.SRGBColorSpace; box.prepend(r.domElement); return r; };
  const R = mk(stage), X = mk(film); R.setClearColor(0x0b0d12); R.outputColorSpace = THREE.SRGBColorSpace; X.outputColorSpace = THREE.LinearSRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const marks = h('canvas'); X.domElement.after(marks); marks.style.pointerEvents = 'none';
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(whole ? 37 : 30, 1, 1, 900);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2018, 1.1)); const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-60, 60, 120); scene.add(key); const rim = new THREE.DirectionalLight(0xffa860, 1.5); rim.position.set(80, 30, -80); scene.add(rim);
  const lamp = new THREE.DirectionalLight(0xffffff, 1.1); scene.add(lamp, lamp.target);
  const VIEWS = { three: [-140, 52, 214, 17, 15, 36], side: [-300, 14, 4, 0, 12, 34], top: [-40, -200, 196, 0, 2, 34] };
  const eye = { p: new THREE.Vector3(...VIEWS[st.view].slice(0, 3)), t: new THREE.Vector3(...VIEWS[st.view].slice(3)) }, goal = { p: eye.p.clone(), t: eye.t.clone() };
  const views = h('div', 'xr-views'); stage.append(views);
  const paintView = row(views, [['three', 'Angle'], ['side', 'From the side'], ['top', 'From below']], () => st.view, (k) => { st.view = k; goal.p.set(...VIEWS[k].slice(0, 3)); goal.t.set(...VIEWS[k].slice(3)); });
  // the tube (tubehead.js), on a rig that is turned to look at the teeth
  const NEAR = 46, tube = tubeHead(R, NEAR); scene.add(tube); off.push(tube.userData.free);
  // The beam is light in the air, added up along each line of sight: a soft-edged pyramid from the source inside the tube, out through
  // its open end, to the sensor. What stands in front of it hides it, and what stands in it cuts it short (from a drawing of depths alone).
  const deep = new THREE.WebGLRenderTarget(4, 4, { depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType), samples: 0 }); off.push(() => deep.dispose());
  const beamU = { on: { value: 0 }, src: { value: new THREE.Vector3() }, mid: { value: g.mid }, ax: { value: g.ax }, ay: { value: g.ay }, n: { value: g.n }, half: { value: new THREE.Vector2(FILM[0] / 2, FILM[1] / 2) }, eye: { value: new THREE.Vector3() }, inv: { value: new THREE.Matrix4() }, depth: { value: deep.depthTexture }, size: { value: new THREE.Vector2() }, start: { value: 0 } };
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: beamU, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `
    uniform vec3 src, mid, ax, ay, n, eye; uniform vec2 half_, size; uniform mat4 inv; uniform sampler2D depth; uniform float on, start;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 uv = gl_FragCoord.xy / size; vec4 q = inv * vec4(uv * 2.0 - 1.0, texture2D(depth, uv).x * 2.0 - 1.0, 1.0); vec3 stop = q.xyz / q.w, d = stop - eye; float far = length(d); d /= far;
      float L = dot(mid - src, n), R = length(mid - src) * 0.62; vec3 c = 0.5 * (mid + src); float b = dot(c - eye, d), h2 = dot(c - eye, c - eye) - b * b, w = sqrt(max(R * R - h2, 0.0)), a = max(b - w, 0.0), z = min(b + w, far); if (w <= 0.0 || z <= a) discard;
      float st = (z - a) / 56.0, t = a + st * hash(gl_FragCoord.xy), sum = 0.0;
      for (int i = 0; i < 56; i++) { vec3 p = eye + d * t - src; float s = dot(p, n) / L; if (s > start && s < 1.0) { vec3 at = src + p / s - mid; vec2 e = abs(vec2(dot(at, ax), dot(at, ay))) / half_; float m = (1.0 - smoothstep(0.72, 1.04, e.x)) * (1.0 - smoothstep(0.72, 1.04, e.y)); sum += m * smoothstep(start, start + 0.10, s) * (0.32 + 0.68 * exp(-3.2 * s)) / (0.34 + s); } t += st; }
      float I = 1.0 - exp(-sum * st * (0.075 + 0.09 * on)); gl_FragColor = vec4(mix(vec3(1.0, 0.50, 0.16), vec3(1.0, 0.82, 0.55), I * I) * I * 0.72, 1.0);
    }`.replaceAll('half_', 'halfS') })); beamU.halfS = beamU.half; beam.frustumCulled = false; beam.renderOrder = 3; scene.add(beam);
  // the sensor, with the live film on its face
  const dark = new THREE.MeshPhysicalMaterial({ color: 0x1d2026, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.4 }), sensor = new THREE.Group(), body = new THREE.Mesh(new RoundedBoxGeometry(FILM[0] + 3.4, FILM[1] + 3.4, 3.2, 5, 1.5), dark); body.position.z = -1.75; sensor.add(body);
  const filmTex = new THREE.CanvasTexture(X.domElement); filmTex.colorSpace = THREE.SRGBColorSpace; filmTex.generateMipmaps = false; filmTex.minFilter = THREE.LinearFilter;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(...FILM), new THREE.MeshBasicMaterial({ map: filmTex, toneMapped: false })); sensor.add(face); scene.add(sensor);
  const things = new THREE.Group(); scene.add(things);
  // the lines a textbook draws: the tooth, the sensor, and half way between
  const rule = (c) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1, 10), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, depthTest: false })); l.renderOrder = 5; scene.add(l); return l; };
  const ruleT = rule(0xffffff), ruleB = rule(0xff8c28);
  const stretch = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.y = a.distanceTo(b); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v1.copy(b).sub(a).normalize()); };
  const wires = []; let ball = null, uni = null, quad = null, filmScene = null, dirty = true, ready = false;
  const files = { b: [], l: [] };

  const wait = h('div', 'xr-hint', 'Loading the teeth…'); wait.style.cssText = 'left:0;right:0;top:46%;text-align:center'; stage.append(wait);
  stuff().then(({ info, vol, gltf }) => {
    if (!alive) return; wait.remove();
    ends = [new THREE.Vector3(...info.ends.crown), new THREE.Vector3(...info.ends.apex)];
    anchor = slob ? new THREE.Vector3(-1.5, 9, -2.7) : new THREE.Vector3(0, 0, -1); // the point the picture is lined up on
    const T = new THREE.Data3DTexture(vol, ...info.n); T.format = THREE.RedFormat; T.type = THREE.UnsignedByteType; T.minFilter = T.magFilter = THREE.LinearFilter; T.unpackAlignment = 1; T.needsUpdate = true; off.push(() => T.dispose());
    // two files down one tooth: together through the crown, then one into each root
    const P = [];
    for (const [k, dz] of [['b', 0.75], ['l', -0.75]]) {
      const q = info.files[k], at = [[-7.1, -13.5, -1 + dz * 1.6], [-7.2, -4, -1.2 + dz], [-7.45, 3, -2 + dz], q[0], q[2], q[4], q[6], q[8], q[Math.min(10, q.length - 1)]];
      for (const p of at) { P.push(new THREE.Vector4(...p, 0.33)); files[k].push(new THREE.Vector3(...p)); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(files[k]), 60, 0.42, 10), new THREE.MeshStandardMaterial({ color: 0xcfd4da, metalness: 0.7, roughness: 0.3 })); m.visible = false; things.add(m); wires.push(m);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 5, 16), m.material); grip.position.copy(files[k][0]).add(new THREE.Vector3(0, -2.4, dz * 1.6)); grip.visible = false; things.add(grip); wires.push(grip);
    }
    ball = new THREE.Mesh(new THREE.SphereGeometry(1.25, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.3, roughness: 0.3 })); ball.visible = false; things.add(ball);
    uni = { vol: { value: T }, size: { value: new THREE.Vector3(...info.size) }, src: { value: g.src }, mid: { value: g.mid }, ax: { value: g.ax }, ay: { value: g.ay }, film: { value: new THREE.Vector2(...FILM) }, top: { value: info.max }, tint: { value: 0 }, seed: { value: 1 }, pts: { value: P }, nP: { value: 9 }, bead: { value: new THREE.Vector4(-999, 0, 0, 0) }, files: { value: 0 } };
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: uni, vertexShader: VERT.replace('varying', 'out'), fragmentShader: FRAG.replace('varying', 'in'), depthTest: false })); quad.frustumCulled = false; filmScene = new THREE.Scene(); filmScene.add(quad);
    const ivory = new THREE.MeshPhysicalMaterial({ color: 0xf3e6cf, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.3, transparent: slob, opacity: slob ? 0.42 : 1, depthWrite: !slob });
    const bone = new THREE.MeshStandardMaterial({ color: 0xd08a78, roughness: 0.8, transparent: true, opacity: slob ? 0.1 : 0.3, depthWrite: false });
    const parts = []; gltf.scene.traverse((o) => { if (o.isMesh) parts.push(o); });
    for (const o of parts) { const m = new THREE.Mesh(o.geometry, /bone/i.test(o.name + (o.parent ? o.parent.name : '')) ? bone : ivory); if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); if (m.material === bone) m.renderOrder = 2; things.add(m); }
    ready = dirty = true;
  }).catch((e) => { console.error(e); wait.textContent = 'The X-ray did not load: ' + e.message; });

  // ---- size
  let W = 0, H = 0;
  const fit = () => {
    const w = stage.clientWidth, hh = stage.clientHeight; if (!w || !hh) return; W = w; H = hh;
    const k = clamp((stage.getBoundingClientRect().width / w) * (devicePixelRatio || 1), 1, 2); R.setPixelRatio(k); R.setSize(w, hh, false); cam.aspect = w / hh; if (whole) cam.setViewOffset(w, hh, w * 0.17, hh * 0.015, w, hh); cam.updateProjectionMatrix(); // (the film takes the right side, so the teeth and the tube stand left of the middle)
    R.getDrawingBufferSize(beamU.size.value); deep.setSize(beamU.size.value.x, beamU.size.value.y);
    X.setPixelRatio(1); X.setSize(whole ? 1440 : 960, whole ? 1080 : 720, false); marks.width = 1320; marks.height = 990; dirty = true;
  };
  const ro = new ResizeObserver(fit); ro.observe(stage); fit();

  // ---- the mouse: on the tube it moves the tube, anywhere else it turns the view
  const cv = R.domElement; cv.style.touchAction = 'none'; const rc = new THREE.Raycaster(), nd = new THREE.Vector2(); let drag = null;
  const onTube = (e) => { const r = cv.getBoundingClientRect(); nd.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); rc.setFromCamera(nd, cam); return rc.intersectObject(tube, true).length > 0; };
  cv.addEventListener('pointerdown', (e) => { drag = { tube: onTube(e), x: e.clientX, y: e.clientY, v: st.v, h: st.h, p: goal.p.clone() }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; if (drag.tube) touched(); });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) { cv.style.cursor = onTube(e) ? 'grab' : 'move'; return; }
    const k = 1660 / root.getBoundingClientRect().width, dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
    if (drag.tube) { const up = st.view === 'top' ? 0 : 1; st.h = clamp(drag.h - dx * 0.11 * (st.view === 'side' ? 0 : 1), -30, 30); st.v = clamp(drag.v - dy * 0.14 * up, -10, 70); now.h = st.h; now.v = st.v; }
    else { const s = new THREE.Spherical().setFromVector3(v1.copy(drag.p).sub(goal.t)); s.theta -= dx * 0.005; s.phi = clamp(s.phi - dy * 0.005, 0.15, 3); goal.p.setFromSpherical(s).add(goal.t); eye.p.copy(goal.p); st.view = ''; paintView(); }
  });
  const up = () => { drag = null; cv.style.cursor = 'default'; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  // ---- words
  let was = '', wasSay = '';
  function words() {
    let t = '', cls = '', s = '';
    if (!slob) {
      const a = land(ends[0]), b = land(ends[1]), mag = 1 + (g.src.distanceTo(g.mid) - FAR) / FAR, k = Math.hypot(b[0] - a[0], b[1] - a[1]) / (ends[0].distanceTo(ends[1]) * mag), pct = Math.round(k * 100), over = Math.abs(now.h) > 9;
      t = k < 0.93 ? 'Foreshortened' : k > 1.07 ? 'Elongated' : over ? 'Contacts overlap' : 'True length'; cls = t === 'True length' ? 'good' : 'bad';
      s = `The tooth looks <b>${pct}%</b> of its real length.<br>` + (k < 0.93 ? 'The tube is too steep, so the roots look short.' : k > 1.07 ? 'The tube is too flat, so the roots stretch off the film.' : over ? 'The beam crosses the contacts at a slant, so the crowns overlap.' : st.sensor === 'par' ? 'Sensor and tooth are parallel, so the length holds even as you tip the tube.' : 'The beam is square to the line half way between tooth and sensor.') + (over && t !== 'Contacts overlap' ? ' The contacts overlap too.' : '');
    } else if (st.play === 'files') {
      const m = Math.abs(now.h) > 2.5, w = now.h > 0 ? 'mesial' : 'distal', o = now.h > 0 ? 'distal' : 'mesial';
      t = m ? 'Now there are two' : 'Looks like one file'; 
      s = !m ? 'One tooth, two roots, one file in each. Straight on, they line up. Move the tube to split them.' : st.tint < 0.5 ? `The tube went <b>${w}</b>. One file went with it and one went against it. Which is lingual?` : `The tube went <b>${w}</b>.<br><b class="b">Lingual</b> went ${w}: same. <b class="o">Buccal</b> went ${o}: opposite.`;
    } else {
      const m = Math.abs(now.h) > 2.5, w = now.h > 0 ? 'mesial' : 'distal', o = now.h > 0 ? 'distal' : 'mesial', B = st.bead && st.bead.buccal;
      if (st.said === null) { t = 'Where is the bead?'; s = m ? `The tube went <b>${w}</b>. Did the bead move with it, or against it?` : 'A metal bead is on the cheek side or the tongue side. One film cannot tell you. Move the tube.'; }
      else { const ok = st.said === B; t = ok ? 'Right' : 'Not this time'; cls = ok ? 'good' : 'bad'; s = `It is <b class="${B ? 'o' : 'b'}">${B ? 'buccal' : 'lingual'}</b>. ` + (B ? 'It moves opposite to the tube.' : 'It moves the same way as the tube.') + '<br><b>Same lingual, opposite buccal.</b>'; }
    }
    if (t + cls !== was) { was = t + cls; tag.textContent = t; tag.className = 'xr-tag ' + cls; }
    if (s !== wasSay) { wasSay = s; say.innerHTML = s; }
  }
  // Arrows on the film: how far each file, or the bead, has come from where it was with the tube straight on.
  function arrows() {
    const c = marks.getContext('2d'), w = marks.width, hh = marks.height; c.clearRect(0, 0, w, hh); if (!slob) return;
    const px = (q) => [(q[0] / FILM[0] + 0.5) * w, (0.5 - q[1] / FILM[1]) * hh];
    const list = st.play === 'files' ? [[files.b[5], OR, 'B', 1], [files.l[5], BL, 'L', 1]] : st.bead ? [[st.bead.p, st.bead.buccal ? OR : BL, st.bead.buccal ? 'B' : 'L', 0]] : [];
    // The still point: the tooth's own middle, half way between the two.
    const mid = st.play === 'files' ? files.b[5].clone().add(files.l[5]).multiplyScalar(0.5) : new THREE.Vector3(3.4, 4.2, -1.7), o = px(land(mid));
    if (Math.abs(now.h) < 2.5) return;
    c.setLineDash([9, 9]); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(o[0], o[1] - 115); c.lineTo(o[0], o[1] + 95); c.stroke(); c.setLineDash([]);
    for (const [p, col, L] of list) {
      const q = px(land(p)), d = q[0] - o[0]; if (Math.abs(d) < 5) continue; const y = Math.max(190, o[1] - 100), C = now.tint > 0.5 ? col : '#fff', s = Math.sign(d), len = Math.max(52, Math.abs(d) * 2);
      c.strokeStyle = c.fillStyle = C; c.lineWidth = 9; c.beginPath(); c.moveTo(o[0] + s * 8, y); c.lineTo(o[0] + s * len, y); c.stroke(); c.beginPath(); c.moveTo(o[0] + s * (len + 24), y); c.lineTo(o[0] + s * len, y - 18); c.lineTo(o[0] + s * len, y + 18); c.fill();
      if (now.tint > 0.5) { c.font = '700 40px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(L, o[0] + s * (len + 50), y); }
    }
  }

  // ---- each frame
  let warm = 0, last = 0, servo = null, moving = 0, flare = 0, gone = [now.v, now.h]; const prev = { k: '' };
  function frame(t) {
    if (!alive) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; if (!W) { fit(); return; } if (root.closest('.warming')) { if (ready && warm > 4) return; if (ready) warm++; }
    const e = 1 - Math.exp(-dt * 7); now.v += (st.v - now.v) * e; now.h += (st.h - now.h) * e; now.a += (lean() - now.a) * e; now.tint += (st.tint - now.tint) * e;
    eye.p.lerp(goal.p, 1 - Math.exp(-dt * 5)); eye.t.lerp(goal.t, 1 - Math.exp(-dt * 5));
    const k = [now.v, now.h, now.a, now.tint].map((x) => x.toFixed(2)).join() + st.play + (st.bead ? st.bead.p.z : '') + st.said; const moved = k !== prev.k || dirty; prev.k = k; dirty = false;
    aim();
    if (ready && moved) {
      uni.tint.value = now.tint; uni.files.value = slob && st.play === 'files' ? 1 : 0; if (slob && st.play === 'bead' && st.bead) uni.bead.value.set(st.bead.p.x, st.bead.p.y, st.bead.p.z, 1.25); else uni.bead.value.set(-999, 0, 0, 0);
      X.render(filmScene, cam); filmTex.needsUpdate = true; words(); arrows(); paintV(); paintH();
    }
    if (ready) {
      const showF = slob && st.play === 'files'; for (let i = 0; i < 4; i++) { wires[i].visible = showF; const c = wires[i].material.color; c.set(0xcfd4da).lerp(new THREE.Color(i < 2 ? OR : BL), now.tint); }
      ball.visible = slob && st.play === 'bead' && st.said !== null; if (ball.visible) { ball.position.copy(st.bead.p); ball.material.color.set(st.bead.buccal ? OR : BL); }
      ruleT.visible = ruleB.visible = !slob && st.view === 'side';
      if (ruleT.visible) { const u = v2.copy(ends[1]).sub(ends[0]).normalize().clone(); stretch(ruleT, ends[0].clone().addScaledVector(u, -6), ends[1].clone().addScaledVector(u, 8)); const m = u.clone().add(g.ay).normalize(), a = new THREE.Vector3(0, -15, 0); stretch(ruleB, a, a.clone().addScaledVector(m, 44)); }
    }
    // the tube looks along the beam; it is drawn nearer than it stands, so that it fits in the picture
    const dir = v1.copy(g.src).sub(AIM).normalize().clone(); tube.position.copy(AIM); tube.lookAt(AIM.x + dir.x, AIM.y + dir.y, AIM.z + dir.z);
    sensor.position.copy(g.mid); sensor.rotation.set(-now.a * DEG, 0, 0);
    tube.updateMatrixWorld(); beamU.src.value.set(0, 0, NEAR + 24); tube.localToWorld(beamU.src.value); beamU.start.value = 0.012; // (the tube stands nearer than it is, and is drawn smaller; so the beam is drawn from inside it, straight to the sensor)
    // sounds: the arm's joints as it is moved, and the long beep of a film being taken each time it comes to rest
    const v = Math.hypot(st.v - now.v, st.h - now.h, (now.v - gone[0]) * 6, (now.h - gone[1]) * 6); gone = [now.v, now.h]; if (v > 0.35) { if (!servo || !servo.alive()) servo = sfx.hum('triangle', 700); if (servo) servo.set(Math.min(0.1, v * 0.02), 95 + Math.min(90, v * 9)); moving = 0.32; flare = 0; } else { if (servo) servo.set(0); if (moving > 0 && !drag && (moving -= dt) <= 0 && ready) { sfx.expose(); flare = 1; } }
    flare = Math.max(0, flare - dt * 2.4); beamU.on.value = flare;
    cam.position.copy(eye.p); cam.up.set(0, 1, 0); cam.lookAt(eye.t); lamp.position.copy(eye.p); lamp.target.position.copy(eye.t); cam.updateMatrixWorld(); beamU.eye.value.copy(cam.position); beamU.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    beam.visible = false; const hid = [ruleT.visible, ruleB.visible]; ruleT.visible = ruleB.visible = false; R.setRenderTarget(deep); R.render(scene, cam); R.setRenderTarget(null); [ruleT.visible, ruleB.visible] = hid; beam.visible = true; R.render(scene, cam);
  }
  raf = requestAnimationFrame(frame);
  return { st, now, g, eye, goal, destroy() { alive = false; if (servo && servo.alive()) servo.stop(); cancelAnimationFrame(raf); ro.disconnect(); root.removeEventListener('click', quiet); off.forEach((f) => f()); filmTex.dispose(); for (const r of [R, X]) { r.dispose(); r.forceContextLoss(); } root.classList.remove('xr'); root.innerHTML = ''; } };
}
