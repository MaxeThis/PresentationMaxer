// Asking a question from the phone, while the plain slides are up.
// The page (index.html) owns the link to the server and hands this file every message. When the presenter is on
// the slides (not in the game show, and not on the Questions game), the page's main view is this file's: the slide
// that is up, one button to ask, and your own questions with where they stand.
//
// A question is some text, the slide it is about, and an optional mark on that slide's picture: tap for a pin,
// or draw round something. The picture is the one the presenter's screen sent the server for that slide; a phone
// loads it only when its owner opens the question sheet. With no picture, a question is still just a question.
const CSS = `
#ask-home { display: flex; flex-direction: column; gap: 14px; }
#ask-home .ask-sub { text-align: center; font-size: 15px; }
#ask-home .ask-t { margin-top: 6px; font-size: 17px; color: var(--dim); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#ask-home .ask-row { display: flex; gap: 12px; align-items: flex-start; padding: 11px 0; border-top: 1px solid var(--line); }
#ask-home .ask-row:first-of-type { border-top: 0; }
#ask-home .ask-row div { flex: 1; min-width: 0; font-size: 16px; font-weight: 600; line-height: 1.3; color: var(--text); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
#ask-home .ask-row span { flex: none; font-size: 13px; font-weight: 800; color: var(--dim); padding-top: 2px; }
#ask-home .ask-row.done span { color: var(--ok); }
#ask-flash { position: fixed; left: 50%; bottom: calc(max(18px, env(safe-area-inset-bottom)) + 10px); transform: translateX(-50%); z-index: 35; background: #fff; color: #111; font-weight: 800; font-size: 16px; border-radius: 99px; padding: 10px 20px; max-width: 92vw; text-align: center; box-shadow: 0 8px 24px rgba(0,0,0,.35); opacity: 0; transition: opacity .25s; pointer-events: none; }
#ask-flash.on { opacity: 1; }
#ask { position: fixed; inset: 0; z-index: 30; display: flex; flex-direction: column; background: radial-gradient(120% 80% at 50% 0%, #1b2370 0%, var(--navy) 45%, var(--ink) 100%); color: var(--text); opacity: 0; transform: translateY(16px); transition: opacity .2s, transform .25s; }
#ask.on { opacity: 1; transform: none; }
#ask .ask-bar { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: max(10px, env(safe-area-inset-top)) 14px 10px; font-weight: 800; font-size: 17px; }
#ask .ask-bar button { font: inherit; font-weight: 800; font-size: 16px; border: 0; border-radius: 99px; padding: 9px 16px; background: rgba(255,255,255,.12); color: var(--text); min-width: 76px; }
#ask .ask-bar .ask-send2 { background: var(--human); color: #2a1700; }
#ask .ask-body { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 4px 14px max(18px, env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 10px; }
#ask .ask-pic { position: relative; border-radius: 12px; overflow: hidden; background: #fff; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; aspect-ratio: 16 / 9; box-shadow: 0 0 0 2px var(--line); }
#ask .ask-pic.got { aspect-ratio: auto; }
#ask .ask-pic img { display: block; width: 100%; height: auto; pointer-events: none; }
#ask .ask-pic canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
#ask .ask-nav { display: flex; align-items: center; gap: 10px; }
#ask .ask-nav button { flex: none; width: 52px; height: 44px; border: 0; border-radius: 12px; background: rgba(255,255,255,.12); color: var(--text); font-size: 18px; font-weight: 800; }
#ask .ask-nav button:disabled { opacity: .25; }
#ask .ask-where { flex: 1; min-width: 0; text-align: center; font-weight: 800; font-size: 16px; line-height: 1.25; }
#ask .ask-where small { display: block; font-size: 13px; font-weight: 600; color: var(--dim); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#ask .ask-where small.live { color: var(--human); }
#ask .ask-hint { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 14px; color: var(--dim); min-height: 34px; }
#ask .ask-hint button { flex: none; font: inherit; font-weight: 800; font-size: 14px; border: 0; border-radius: 99px; padding: 7px 14px; background: rgba(255,255,255,.12); color: var(--text); }
#ask textarea { width: 100%; font: inherit; font-size: 18px; font-weight: 600; line-height: 1.3; padding: 13px 14px; border-radius: 14px; border: 2px solid var(--line); background: #0a0e2c; color: var(--text); outline: none; resize: none; }
#ask textarea:focus { border-color: var(--human); }
#ask .ask-count { text-align: right; font-size: 13px; color: var(--dim); margin-top: -4px; }
#ask .ask-note { text-align: center; font-size: 15px; font-weight: 800; color: var(--human); min-height: 20px; }
`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MAX = 240;

let sock = null;      // the page's link to the server
let deck = null;      // the slide on show: { index, step, count, kind, title }
let frames = [];      // pictures the server holds: [index, step, version, title], in deck order
let mine = [];        // this phone's own questions
let sheet = null;     // the question sheet, while it is open
let flashTimer = null;

function css() { if (!document.getElementById('ask-css')) { const st = document.createElement('style'); st.id = 'ask-css'; st.textContent = CSS; document.head.append(st); } }
function flash(text) {
  css();
  let el = document.getElementById('ask-flash'); if (!el) { el = document.createElement('div'); el.id = 'ask-flash'; document.body.append(el); }
  el.textContent = text; el.classList.add('on');
  clearTimeout(flashTimer); flashTimer = setTimeout(() => el.classList.remove('on'), 2600);
}

const Ask = window.Ask = {
  open(ws) { sock = ws; },
  // Every message the page gets passes here. Returns true if it was one of these.
  msg(m) {
    if (!m || Array.isArray(m)) return false;
    if (m.type === 'deck') { deck = m.deck; frames = m.frames || []; paintHome(); if (sheet) paintWhere(); return true; }
    if (m.type === 'mine') {
      mine = m.list || [];
      if (sheet && sheet.sending) {
        sheet.sending = false; clearTimeout(sheet.wait);
        if (/^Sent/.test(m.note || '')) { close(); flash(m.note); } else if (m.note) sheet.q('.ask-note').textContent = m.note;
      } else if (m.note && !sheet) flash(m.note);
      paintHome(); return true;
    }
    return false;
  },
  // The page's main view while the plain slides are up.
  home(main) {
    css();
    main.innerHTML = '<div id="ask-home"></div>';
    paintHome();
  },
  get sheet() { return sheet; }, // for testing
};

function paintHome() {
  const box = document.getElementById('ask-home'); if (!box) return;
  const where = deck && deck.count ? `Slide ${deck.index + 1} of ${deck.count}` : 'The slides are up';
  const rows = mine.slice().reverse().map((q) => `<div class="ask-row${q.done ? ' done' : ''}"><div>${esc(q.text)}</div><span>${q.done ? 'Answered' : 'In the queue'}</span></div>`).join('');
  box.innerHTML = `<div class="card"><div class="cat">On the big screen</div><div class="qtext">${where}</div>${deck && deck.title ? `<div class="ask-t">${esc(deck.title)}</div>` : ''}</div>
    <button class="go" id="ask-open">Ask a question</button>
    <p class="ask-sub">It joins the queue on the big screen. You can pin it to the part of a slide you mean.</p>
    ${rows ? `<div class="card"><div class="cat" style="margin-bottom:4px">Your questions</div>${rows}</div>` : ''}`;
  box.querySelector('#ask-open').addEventListener('click', open);
}

// ------------------------------------------------------------ the question sheet
function open() {
  if (sheet) return;
  css();
  const el = document.createElement('div'); el.id = 'ask';
  el.innerHTML = `<div class="ask-bar"><button class="ask-x" type="button">Cancel</button><span>Ask a question</span><button class="ask-send2" type="button">Send</button></div>
    <div class="ask-body">
      <div class="ask-frame">
        <div class="ask-pic"><img alt=""><canvas></canvas></div>
        <div class="ask-nav" style="margin-top:10px"><button class="ask-prev" type="button" aria-label="Earlier slide">◀</button><div class="ask-where"></div><button class="ask-next" type="button" aria-label="Later slide">▶</button></div>
        <div class="ask-hint"><span>Tap the slide to drop a pin, or circle a part of it.</span><button class="ask-clear" type="button" hidden>Clear mark</button></div>
      </div>
      <textarea class="ask-text" maxlength="${MAX}" rows="3" placeholder="Type your question"></textarea>
      <div class="ask-count">0 / ${MAX}</div>
      <button class="go ask-send" type="button">Send question</button>
      <p class="ask-note"></p>
    </div>`;
  document.body.append(el);
  const q = (s) => el.querySelector(s);
  // The pictures on offer are the ones known as the sheet opens, so the slide under your thumb does not change
  // while the presenter clicks on. It opens on the slide that is up now (or the nearest one before it).
  const list = frames.slice();
  let at = -1;
  if (deck) for (let i = 0; i < list.length; i++) if (list[i][0] < deck.index || (list[i][0] === deck.index && list[i][1] <= deck.step)) at = i;
  if (at < 0 && list.length) at = 0;
  sheet = { el, q, list, at, mark: null, draw: null, sending: false, wait: null };
  q('.ask-x').addEventListener('click', close);
  q('.ask-send').addEventListener('click', submit); q('.ask-send2').addEventListener('click', submit);
  q('.ask-prev').addEventListener('click', () => turn(-1)); q('.ask-next').addEventListener('click', () => turn(1));
  q('.ask-clear').addEventListener('click', () => { sheet.mark = null; paintMark(); });
  q('.ask-text').addEventListener('input', () => { q('.ask-count').textContent = q('.ask-text').value.length + ' / ' + MAX; q('.ask-note').textContent = ''; });
  q('img').addEventListener('load', () => { q('.ask-pic').classList.add('got'); paintMark(); });
  const pic = q('.ask-pic');
  const spot = (e) => { const r = pic.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)), r.height / r.width]; };
  pic.addEventListener('pointerdown', (e) => {
    if (sheet.draw) return;
    e.preventDefault(); const [x, y] = spot(e);
    sheet.draw = { id: e.pointerId, pts: [x, y], far: 0 }; sheet.mark = null;
    try { pic.setPointerCapture(e.pointerId); } catch { /* an old browser */ }
    paintMark();
  });
  pic.addEventListener('pointermove', (e) => {
    const d = sheet && sheet.draw; if (!d || e.pointerId !== d.id) return;
    const [x, y, k] = spot(e), n = d.pts.length, dx = x - d.pts[n - 2], dy = (y - d.pts[n - 1]) * k, step = Math.hypot(dx, dy);
    if (step < 0.012) return;
    d.far += step; if (d.pts.length < 160) d.pts.push(x, y);
    paintMark();
  });
  const lift = (e) => {
    const d = sheet && sheet.draw; if (!d || e.pointerId !== d.id) return;
    sheet.draw = null;
    sheet.mark = d.far < 0.04 ? { x: d.pts[0], y: d.pts[1] } : { path: d.pts }; // a tap is a pin; a drag is a line round something
    paintMark();
  };
  pic.addEventListener('pointerup', lift); pic.addEventListener('pointercancel', lift);
  addEventListener('resize', paintMark);
  paintWhere(true);
  requestAnimationFrame(() => el.classList.add('on'));
}
function close() {
  if (!sheet) return;
  const el = sheet.el; clearTimeout(sheet.wait); removeEventListener('resize', paintMark); sheet = null;
  el.classList.remove('on'); setTimeout(() => el.remove(), 260);
}
function turn(by) {
  if (!sheet) return;
  const to = sheet.at + by; if (to < 0 || to >= sheet.list.length) return;
  sheet.at = to; sheet.mark = null; sheet.draw = null;
  paintWhere(true);
}
// Which slide the question is about. With load, the picture is fetched too.
function paintWhere(load = false) {
  if (!sheet) return;
  const { q, list, at } = sheet, f = list[at];
  q('.ask-frame').hidden = !f;
  if (!f) return;
  const [index, step, v, title] = f, parts = list.filter((x) => x[0] === index).length, live = deck && deck.index === index && deck.step === step;
  q('.ask-where').innerHTML = `Slide ${index + 1}${parts > 1 ? ', part ' + (list.filter((x) => x[0] === index && x[1] <= step).length) : ''}<small class="${live ? 'live' : ''}">${live ? 'On screen now' : esc(title || 'Shown earlier')}</small>`;
  q('.ask-prev').disabled = at <= 0; q('.ask-next').disabled = at >= list.length - 1;
  if (load) { q('.ask-pic').classList.remove('got'); q('img').src = `/frame/${index}-${step}?v=${v}`; paintMark(); }
}
function paintMark() {
  if (!sheet) return;
  const { q } = sheet, cv = q('canvas'), w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
  const live = sheet.draw ? { path: sheet.draw.pts } : sheet.mark;
  q('.ask-clear').hidden = !sheet.mark;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  if (!live) return;
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (live.path) {
    const p = live.path;
    for (const [col, wide] of [['#fff', 7], ['#FF8C28', 4]]) {
      c.beginPath(); c.moveTo(p[0] * w, p[1] * h); for (let i = 2; i + 1 < p.length; i += 2) c.lineTo(p[i] * w, p[i + 1] * h);
      if (p.length < 4) c.lineTo(p[0] * w + 0.01, p[1] * h);
      c.strokeStyle = col; c.lineWidth = wide; c.stroke();
    }
  } else {
    const x = live.x * w, y = live.y * h, s = 0.95;
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-5, -12, -17, -20, -17, -33); c.arc(0, -33, 17, Math.PI, 0); c.bezierCurveTo(17, -20, 5, -12, 0, 0); c.closePath();
    c.fillStyle = '#FF8C28'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = '#fff'; c.stroke();
    c.beginPath(); c.arc(0, -33, 6.5, 0, 6.3); c.fillStyle = '#fff'; c.fill();
    c.restore();
  }
}
function submit() {
  if (!sheet || sheet.sending) return;
  const { q, list, at } = sheet, text = q('.ask-text').value.trim(), f = list[at], note = q('.ask-note');
  if (text.length < 2) { note.textContent = 'Type your question first.'; q('.ask-text').focus(); return; }
  if (!sock || sock.readyState !== 1) { note.textContent = 'Not connected. Try again in a moment.'; return; }
  const k = sheet.mark, mark = !f || !k ? null : k.path ? { path: k.path.map((v) => Math.round(v * 1000) / 1000) } : { x: k.x, y: k.y };
  sheet.sending = true; note.textContent = 'Sending…';
  sock.send(JSON.stringify({ type: 'ask', text, index: f ? f[0] : deck ? deck.index : 0, step: f ? f[1] : deck ? deck.step : 0, mark }));
  sheet.wait = setTimeout(() => { if (sheet) { sheet.sending = false; note.textContent = 'Not sent. Try again.'; } }, 5000);
}

// The page may have opened its link, and drawn itself, before this file loaded.
try { if (typeof ws !== 'undefined' && ws) Ask.open(ws); } catch { /* the page will call open() */ }
for (const m of (window.askEarly || []).splice(0)) Ask.msg(m); // what the server said before this file was ready
try { if (typeof rerender === 'function') rerender(); } catch { /* nothing drawn yet */ }
