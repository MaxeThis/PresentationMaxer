// A panoramic X-ray to click through (`::lab pan`, mounted by labs.js). Click anything to see what it is, be quizzed
// on it, or step through what is wrong in it.
// Nobody was X-rayed. The picture was worked out from a 3D anatomy model, the way a panoramic machine sweeps a jaw,
// with the findings built in. BodyParts3D (c) The Database Center for Life Science, CC BY 4.0.
// pan-map.png says what every spot is (its red is a number; pan-map.json gives each number its name).
const DIR = '/assets/xray/';
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CSS = `
.pan { position: absolute; inset: 0; border-radius: 26px; overflow: hidden; background: #070707; box-shadow: 0 0 0 3px #111; color: #fff; }
.pan canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: crosshair; touch-action: none; }
.pan .p-modes { position: absolute; left: 22px; bottom: 20px; display: flex; gap: 10px; }
.pan .p-card { position: absolute; right: 22px; bottom: 20px; width: 520px; padding: 17px 22px 18px; border-radius: 18px; background: rgba(14,14,16,.88); border: 2px solid rgba(255,255,255,.16); font-size: 23px; line-height: 1.28; }
.pan .p-card h4 { margin: 0 0 5px; font-size: 31px; line-height: 1.12; color: #FF8C28; }
.pan .p-card .ok { color: #4ade80; } .pan .p-card .no { color: #ff7a6b; }
.pan .p-card button { margin-top: 11px; }
.pan .p-hover { position: absolute; padding: 5px 13px; border-radius: 99px; background: rgba(0,0,0,.78); font-size: 21px; font-weight: 700; pointer-events: none; opacity: 0; white-space: nowrap; transform: translate(-50%, -170%); }
.pan .p-side { position: absolute; top: 18px; font-size: 25px; font-weight: 700; color: rgba(255,255,255,.6); pointer-events: none; }
.pan .p-made { position: absolute; left: 0; right: 0; bottom: 5px; text-align: center; font-size: 14px; color: rgba(255,255,255,.38); pointer-events: none; }
.whole .pan { border-radius: 0; box-shadow: none; }
.whole .pan::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 420px; pointer-events: none; background: linear-gradient(transparent, rgba(0,0,0,.82)); }
.whole .pan > :not(canvas) { z-index: 1; }
.whole .p-card { left: 80px; right: auto; bottom: 122px; width: 1150px; padding: 0; background: none; border: 0; border-radius: 0; font-size: 30px; text-shadow: 0 2px 14px #000; pointer-events: none; }
.whole .p-card h4 { font-size: 62px; } .whole .p-card button { pointer-events: auto; }
.whole .p-modes { left: auto; right: 80px; bottom: 48px; } .whole .p-side { top: 48%; font-size: 34px; }
.whole .p-made { bottom: 14px; }
`;
const T = { condyle: ['Condyle', 'The head of the lower jaw. It sits in the joint in front of the ear.'], coronoid: ['Coronoid process', 'Where the temporalis muscle pulls the jaw shut.'], angle: ['Angle of the mandible', 'The corner of the jaw, under the masseter.'],
  canal: ['Mandibular canal', 'The tunnel for the nerve that feels the lower teeth and lip.'], mental: ['Mental foramen', 'Where the nerve comes out to the chin and lip. It can pass for a lesion at a premolar root.'], sinus: ['Maxillary sinus', 'An air space. The upper molar roots often sit right under its floor.'],
  nasal: ['Nasal cavity', 'Air, so it looks dark.'], palate: ['Hard palate', 'The floor of the nose and the roof of the mouth, seen edge on.'], eminence: ['Articular eminence', 'The bump the condyle slides down and forward on as the mouth opens.'] };
const FIND = { t48: ['Impacted third molar', 'Tooth 32 is tipped forward against tooth 31, with its roots by the nerve canal.'], lesion: ['Dark area at the root tip', 'Bone is missing at the end of a root of tooth 30.'], caries: ['Decay between the teeth', 'A dark bite out of the back of tooth 13, just above the contact.'],
  t26: ['Crown on a root filled tooth', 'Tooth 14. Metal stops the beam, so it is pure white.'], t35: ['Root canal filling', 'Tooth 20. The white line runs down the canal to the tip.'], t37: ['Metal filling', 'Tooth 18. A bright cap on the biting surface.'] };
const KIND = ['', 'central incisor', 'lateral incisor', 'canine', 'first premolar', 'second premolar', 'first molar', 'second molar', 'third molar'];
const uni = (f) => { const q = Math.floor(f / 10), n = f % 10; return q === 1 ? 9 - n : q === 2 ? 8 + n : q === 3 ? 25 - n : 24 + n; }; // tooth number as American charts count
function tell(key) {
  if (!key) return null; if (FIND[key]) return FIND[key];
  const t = /^t(\d\d)$/.exec(key); if (t) { const f = +t[1], q = Math.floor(f / 10); return [`Tooth ${uni(f)}`, `${q < 3 ? 'Upper' : 'Lower'} ${q === 1 || q === 4 ? 'right' : 'left'} ${KIND[f % 10]}.`]; }
  const m = /^(.*?)([RL])?$/.exec(key), w = T[m[1]]; return w ? [w[0], w[1] + (m[2] ? ` This is the ${m[2] === 'R' ? 'right' : 'left'} one.` : '')] : null;
}
const QUIZ = [['condyle', 'a condyle'], ['mental', 'a mental foramen'], ['sinus', 'a maxillary sinus'], ['canal', 'a mandibular canal'], ['coronoid', 'a coronoid process'], ['t48', 'the impacted tooth'], ['palate', 'the hard palate'], ['eminence', 'an articular eminence'], ['lesion', 'the dark area at a root tip'], ['caries', 'the decay between two teeth'], ['nasal', 'the nasal cavity'], ['angle', 'an angle of the mandible']];
let styled = false, kept = null;
const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
const stuff = () => (kept ||= Promise.all([image(DIR + 'pan.jpg'), image(DIR + 'pan-map.png'), fetch(DIR + 'pan-map.json').then((r) => r.json())]).catch((e) => { kept = null; throw e; }));

export function mountPan(root) {
  if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }
  root.innerHTML = ''; const box = h('div', 'pan'), cv = h('canvas'), c = cv.getContext('2d'); root.append(box); box.append(cv);
  const quiet = (e) => e.stopPropagation(); root.addEventListener('click', quiet);
  box.append(Object.assign(h('div', 'p-side', 'R'), { style: 'left:26px' }), Object.assign(h('div', 'p-side', 'L'), { style: 'right:26px' }));
  const hover = h('div', 'p-hover'), card = h('div', 'p-card'), modes = h('div', 'p-modes'); box.append(hover, h('div', 'p-made', 'Not a real patient. Worked out from a 3D model: BodyParts3D © DBCLS, CC BY 4.0'), modes, card);
  let alive = true, raf = 0, W = 0, H = 0, K = 1, img = null, map = null, mw = 0, mh = 0, names = {}, num = {}, masks = new Map();
  const st = { mode: 'look', pick: null, colour: '#FF8C28', at: 0, q: null, qi: 0, score: 0, fi: -1, over: null };
  const cam = { x: 0.5, y: 0.5, z: 1 }, goal = { x: 0.5, y: 0.5, z: 1 };

  const btn = (t, fn) => { const b = h('button', '', t); b.addEventListener('click', () => { fn(); b.blur(); }); return b; };
  const MODES = [['look', 'Click to review'], ['find', "What's wrong here?"], ['quiz', 'Quiz the room']].map(([k, t]) => { const b = btn(t, () => start(k)); modes.append(b); return [k, b]; });
  modes.append(btn('Whole picture', () => { goal.x = goal.y = 0.5; goal.z = 1; }));
  const FK = Object.keys(FIND);
  function start(k) {
    st.mode = k; st.pick = null; goal.x = goal.y = 0.5; goal.z = 1; for (const [m, b] of MODES) b.classList.toggle('on', m === k);
    if (k === 'look') put('Click anything', 'Teeth, joints, nerve canals, air spaces. Scroll to zoom, drag to move.');
    if (k === 'find') { st.fi = -1; put('Six things to find', 'Let the room look first, then step through them.', ['Show the first', step]); }
    if (k === 'quiz') { st.q = QUIZ.slice().sort(() => Math.random() - 0.5).slice(0, 6); st.qi = 0; st.score = 0; ask(); }
  }
  function put(title, text, act, cls = '') { card.innerHTML = ''; card.append(h('h4', cls, title), h('div', '', text)); if (act) card.append(btn(act[0], act[1])); }
  function mark(key, colour = '#FF8C28', zoom = 0) { st.pick = key; st.colour = colour; st.at = performance.now(); if (zoom && num[key]) { goal.x = num[key][1]; goal.y = num[key][2] + 0.04; goal.z = zoom; } }
  function step() { st.fi++; if (st.fi >= FK.length) return start('find'); const k = FK[st.fi]; mark(k, '#FF8C28', k === 'caries' || k === 'lesion' ? 3 : 2.3); put(`${st.fi + 1}. ${FIND[k][0]}`, FIND[k][1], [st.fi < FK.length - 1 ? 'Next' : 'Done', step]); }
  function ask() { if (st.qi >= st.q.length) { st.pick = null; const s = st.score; return put(`${s} out of ${st.q.length}`, s === st.q.length ? 'A clean sweep.' : 'Go again?', ['Play again', () => start('quiz')]); } st.pick = null; st.wait = false; put(`Click ${st.q[st.qi][1]}`, `Question ${st.qi + 1} of ${st.q.length}`); }
  const base = (k) => (k && !/^t\d/.test(k) ? k.replace(/[RL]$/, '') : k);
  function hit(key) {
    if (st.mode === 'quiz') {
      if (st.wait || !st.q || st.qi >= st.q.length) return; const want = st.q[st.qi][0], ok = base(key) === want; if (!key) return;
      if (ok) st.score++; const show = ok ? key : Object.keys(num).find((k) => base(k) === want); st.wait = true; mark(show, ok ? '#34d26a' : '#ff6b5a', want === 'caries' || want === 'lesion' ? 2.6 : 0);
      const said = tell(key); put(ok ? 'Yes' : 'No, it is here', (ok ? '' : `You clicked: ${said ? said[0].toLowerCase() : 'something else'}. `) + tell(show)[1], [st.qi < st.q.length - 1 ? 'Next' : 'Score', () => { st.qi++; goal.x = goal.y = 0.5; goal.z = 1; ask(); }], ok ? 'ok' : 'no'); return;
    }
    if (st.mode === 'find') { if (FIND[key]) { st.fi = FK.indexOf(key) - 1; step(); } return; }
    const t = tell(key); if (!t) { st.pick = null; return start('look'); } mark(key); put(t[0], t[1]);
  }
  // ---- where things are
  const whole = root.classList.contains('whole');
  const view = () => { const s = Math.min(W / 2400, H / 1160) * cam.z, x = W / 2 - cam.x * 2400 * s, y = H / 2 - cam.y * 1160 * s; return { s, x, y }; };
  const idAt = (px, py) => { const v = view(), x = Math.floor(((px - v.x) / v.s / 2400) * mw), y = Math.floor(((py - v.y) / v.s / 1160) * mh); if (!map || x < 0 || y < 0 || x >= mw || y >= mh) return null;
    for (const r of [0, 3, 6]) for (const [dx, dy] of r ? [[r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]) { const k = names[map[((y + dy) * mw + x + dx) * 4]]; if (k) return k; } return null; };
  // The shape of one thing, filled lightly and edged, made once from the map.
  function mask(key, colour) {
    const id = key + colour; if (masks.has(id)) return masks.get(id); const n = num[key]; if (!n) return null;
    const flat = document.createElement('canvas'); flat.width = mw; flat.height = mh; const a = flat.getContext('2d'), d = a.createImageData(mw, mh);
    for (let i = 0; i < mw * mh; i++) if (map[i * 4] === n[0]) { d.data[i * 4 + 3] = 255; } a.putImageData(d, 0, 0); a.globalCompositeOperation = 'source-in'; a.fillStyle = colour; a.fillRect(0, 0, mw, mh);
    const o = document.createElement('canvas'); o.width = mw * 2; o.height = mh * 2; const b = o.getContext('2d');
    for (let k = 0; k < 16; k++) b.drawImage(flat, Math.cos(k * 0.3927) * 5, Math.sin(k * 0.3927) * 5, mw * 2, mh * 2);
    b.globalCompositeOperation = 'destination-out'; b.drawImage(flat, 0, 0, mw * 2, mh * 2); b.globalCompositeOperation = 'source-over'; b.globalAlpha = 0.3; b.drawImage(flat, 0, 0, mw * 2, mh * 2);
    masks.set(id, o); return o;
  }
  const fit = () => { const w = box.clientWidth, hh = box.clientHeight; if (!w || !hh) return; W = w; H = hh; K = clamp((box.getBoundingClientRect().width / w) * (devicePixelRatio || 1), 1, 2); cv.width = Math.round(w * K); cv.height = Math.round(hh * K); };
  const ro = new ResizeObserver(fit); ro.observe(box); fit();
  const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height]; };
  const hold = () => { const m = 0.5 / goal.z; goal.x = clamp(goal.x, m, 1 - m); goal.y = clamp(goal.y, m, 1 - m); };
  let drag = null;
  cv.addEventListener('pointerdown', (e) => { const p = at(e); drag = { p, x: goal.x, y: goal.y, far: false }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    const p = at(e); if (drag) { const dx = p[0] - drag.p[0], dy = p[1] - drag.p[1]; if (Math.hypot(dx, dy) > 8) drag.far = true; if (drag.far) { const s = view().s; goal.x = drag.x - dx / s / 2400; goal.y = drag.y - dy / s / 1160; hold(); } return; }
    const k = st.mode === 'look' ? idAt(...p) : null, t = tell(k); st.over = k; hover.style.opacity = t ? 1 : 0; if (t) { hover.textContent = t[0]; hover.style.left = p[0] + 'px'; hover.style.top = p[1] + 'px'; }
  });
  cv.addEventListener('pointerup', (e) => { const d = drag; drag = null; if (d && !d.far) hit(idAt(...at(e))); }); cv.addEventListener('pointercancel', () => { drag = null; }); cv.addEventListener('pointerleave', () => { st.over = null; hover.style.opacity = 0; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = at(e), v = view(), fx = (p[0] - v.x) / v.s / 2400, fy = (p[1] - v.y) / v.s / 1160, z = clamp(goal.z * Math.exp(-e.deltaY * 0.002), 1, 5), r = goal.z / z; goal.x = fx + (goal.x - fx) * r; goal.y = fy + (goal.y - fy) * r; goal.z = z; hold(); }, { passive: false });
  let last = 0;
  const tick = (t) => {
    if (!alive) return; raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; if (!W) { fit(); return; } if (root.closest(".warming")) { if (last && root._n > 40) return; root._n = (root._n || 0) + 1; }
    const e = 1 - Math.exp(-dt * 6); for (const k of ['x', 'y', 'z']) cam[k] += (goal[k] - cam[k]) * e;
    c.setTransform(K, 0, 0, K, 0, 0); c.fillStyle = '#070707'; c.fillRect(0, 0, W, H); if (!img) return; const v = view(); c.imageSmoothingQuality = 'high'; c.drawImage(img, v.x, v.y, 2400 * v.s, 1160 * v.s);
    if (whole) for (const [y0, dir] of [[v.y, 1], [v.y + 1160 * v.s, -1]]) { const g = c.createLinearGradient(0, y0, 0, y0 + dir * 90); g.addColorStop(0, '#070707'); g.addColorStop(1, 'rgba(7,7,7,0)'); c.fillStyle = g; c.fillRect(0, dir > 0 ? y0 : y0 - 90, W, 90); } // (no edge to the film: it goes off into the dark)
    if (st.over && st.over !== st.pick) { const m = mask(st.over, '#ffffff'); if (m) { c.globalAlpha = 0.45; c.drawImage(m, v.x, v.y, 2400 * v.s, 1160 * v.s); } }
    if (st.pick) { const m = mask(st.pick, st.colour); if (m) { c.globalAlpha = clamp((performance.now() - st.at) / 250, 0, 1) * (0.86 + 0.14 * Math.sin(t / 260)); c.drawImage(m, v.x, v.y, 2400 * v.s, 1160 * v.s); } } c.globalAlpha = 1;
  };
  raf = requestAnimationFrame(tick);
  stuff().then(([a, m, j]) => { if (!alive) return; const k = document.createElement('canvas'); mw = k.width = m.width; mh = k.height = m.height; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0); map = g.getImageData(0, 0, mw, mh).data; num = j; for (const n in j) names[j[n][0]] = n; img = a; }).catch((e) => put('The picture did not load', e.message));
  start('look');
  return { st, hit, start, step, destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); root.removeEventListener('click', quiet); root.innerHTML = ''; } };
}
