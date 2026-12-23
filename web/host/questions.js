// Questions from the room, on the presenter's screen.
// While the plain slides are up, this file:
//   tells the server which slide is on show, and sends it a small picture of each slide as it is shown,
//     so a phone can pick the slide its question is about and drop a pin on it;
//   shows each new question for a few seconds at the side, and keeps a count in the corner;
//   opens the queue (Q), and on a click goes to the question's slide with its pin or circle drawn on it;
//   shows a join code on any slide (J).
// The server keeps the queue (server/questions.js). Nothing here touches the game show or the Questions game.
import { snapshot } from './dominoes.js';

const CSS = `
#q-ui { position: fixed; inset: 0; z-index: 20; pointer-events: none; font-family: 'Outfit', system-ui, sans-serif; --u: min(1vw, 1.78vh); --orange: #FF8C28; }
#q-ui[hidden] { display: none; }
#q-ui button { font: inherit; cursor: pointer; }
#q-badge { position: absolute; left: calc(1.2 * var(--u)); top: calc(1.2 * var(--u)); display: none; align-items: center; gap: calc(.6 * var(--u)); padding: calc(.45 * var(--u)) calc(1.1 * var(--u)); border-radius: 99px;
  background: rgba(12,12,14,.86); color: #fff; font-weight: 800; font-size: calc(1.25 * var(--u)); pointer-events: auto; cursor: pointer; }
#q-badge.on { display: flex; }
#q-ui.brawl #q-badge { left: 31%; top: calc(2.2 * var(--u)); }
#q-badge i { width: calc(.8 * var(--u)); height: calc(.8 * var(--u)); border-radius: 50%; background: var(--orange); }
#q-badge small { font-weight: 600; font-size: calc(1 * var(--u)); opacity: .6; }
#q-toasts { position: absolute; right: calc(1.6 * var(--u)); top: 17%; width: calc(31 * var(--u)); display: flex; flex-direction: column; gap: calc(1 * var(--u)); }
.q-toast { pointer-events: auto; cursor: pointer; background: rgba(12,12,14,.93); color: #fff; border-left: calc(.55 * var(--u)) solid var(--orange); border-radius: calc(1.1 * var(--u)); padding: calc(1.1 * var(--u)) calc(1.4 * var(--u));
  box-shadow: 0 calc(1 * var(--u)) calc(3 * var(--u)) rgba(0,0,0,.28), 0 0 0 1px rgba(255,255,255,.14); transform: translateX(118%); opacity: 0; transition: transform .5s cubic-bezier(.18,.9,.22,1.03), opacity .35s; }
.q-toast.in { transform: none; opacity: 1; }
.q-who { font-size: calc(1.2 * var(--u)); font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: var(--orange); }
.q-who span { color: rgba(255,255,255,.55); }
.q-text { font-size: calc(1.75 * var(--u)); font-weight: 600; line-height: 1.25; margin-top: calc(.3 * var(--u)); overflow-wrap: anywhere; }
.q-toast .q-text { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
#q-panel { position: absolute; right: 0; top: 0; bottom: 0; width: calc(36 * var(--u)); display: flex; flex-direction: column; background: #0c0c0e; color: #fff; padding: calc(1.6 * var(--u)) calc(1.6 * var(--u)) calc(1.2 * var(--u));
  box-shadow: calc(-1 * var(--u)) 0 calc(4 * var(--u)) rgba(0,0,0,.3); transform: translateX(104%); transition: transform .4s cubic-bezier(.2,.9,.2,1); pointer-events: auto; }
#q-panel.on { transform: none; }
.q-head { display: flex; align-items: baseline; justify-content: space-between; gap: 1em; font-size: calc(2.3 * var(--u)); font-weight: 800; }
.q-head small { font-size: calc(1.1 * var(--u)); font-weight: 600; color: rgba(255,255,255,.5); }
#q-list { flex: 1; overflow-y: auto; margin: calc(1 * var(--u)) calc(-.6 * var(--u)) 0; padding: 0 calc(.6 * var(--u)); }
.q-item { display: flex; gap: calc(1 * var(--u)); align-items: flex-start; padding: calc(1 * var(--u)); margin-bottom: calc(.7 * var(--u)); border-radius: calc(1 * var(--u)); background: rgba(255,255,255,.07); cursor: pointer; }
.q-item:hover { background: rgba(255,255,255,.14); }
.q-item.now { outline: calc(.22 * var(--u)) solid var(--orange); }
.q-item.done { opacity: .45; }
.q-item .q-text { font-size: calc(1.5 * var(--u)); }
.q-n { flex: none; width: calc(2.6 * var(--u)); height: calc(2.6 * var(--u)); border-radius: 50%; background: var(--orange); color: #1a1205; font-weight: 800; font-size: calc(1.3 * var(--u)); display: grid; place-items: center; }
.q-item.done .q-n { background: #5b5d63; color: #fff; }
.q-body { flex: 1; min-width: 0; }
.q-acts { flex: none; display: flex; flex-direction: column; gap: calc(.4 * var(--u)); }
.q-acts button { width: calc(2.6 * var(--u)); height: calc(2.6 * var(--u)); border-radius: 50%; border: 0; background: rgba(255,255,255,.14); color: #fff; font-size: calc(1.3 * var(--u)); font-weight: 800; }
.q-acts button:hover { background: var(--orange); color: #1a1205; }
.q-none { color: rgba(255,255,255,.5); font-size: calc(1.5 * var(--u)); font-weight: 600; line-height: 1.35; padding: calc(1 * var(--u)); }
.q-foot { display: flex; gap: calc(1.2 * var(--u)); align-items: center; padding-top: calc(1 * var(--u)); border-top: 1px solid rgba(255,255,255,.16); font-size: calc(1.15 * var(--u)); font-weight: 600; color: rgba(255,255,255,.6); line-height: 1.35; }
.q-foot b { color: #fff; }
.q-qr { flex: none; width: calc(9 * var(--u)); height: calc(9 * var(--u)); background: #fff; border-radius: calc(.7 * var(--u)); padding: calc(.5 * var(--u)); }
.q-qr svg { display: block; width: 100%; height: 100%; }
#q-cap { position: absolute; left: 50%; bottom: calc(3 * var(--u)); transform: translate(-50%, 140%); width: max-content; max-width: 82vw; background: rgba(12,12,14,.95); color: #fff; border-radius: calc(1.6 * var(--u)); padding: calc(1.3 * var(--u)) calc(1.8 * var(--u)) calc(1.2 * var(--u));
  box-shadow: 0 calc(1 * var(--u)) calc(4 * var(--u)) rgba(0,0,0,.35), 0 0 0 1px rgba(255,255,255,.14); transition: transform .45s cubic-bezier(.2,.9,.2,1), opacity .3s, visibility 0s .45s; pointer-events: auto; opacity: 0; visibility: hidden; }
#q-cap.on { transform: translate(-50%, 0); opacity: 1; visibility: visible; transition: transform .45s cubic-bezier(.2,.9,.2,1), opacity .3s; }
#q-cap .q-text { font-size: calc(2.5 * var(--u)); font-weight: 800; line-height: 1.2; }
.q-btns { display: flex; flex-wrap: wrap; gap: calc(.7 * var(--u)); margin-top: calc(1 * var(--u)); }
.q-btns button { border: 1px solid rgba(255,255,255,.3); background: rgba(255,255,255,.08); color: #fff; font-weight: 800; font-size: calc(1.2 * var(--u)); border-radius: 99px; padding: calc(.45 * var(--u)) calc(1.2 * var(--u)); }
.q-btns button:hover { background: rgba(255,255,255,.22); }
.q-btns button.main { background: var(--orange); border-color: var(--orange); color: #1a1205; }
.q-btns kbd { font: inherit; font-weight: 600; opacity: .6; margin-left: .5em; }
#q-mark { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
#q-mark .ring { animation: q-ring 1.5s ease-out infinite; transform-box: fill-box; transform-origin: center; }
@keyframes q-ring { from { transform: scale(.4); opacity: .9; } to { transform: scale(2.6); opacity: 0; } }
#q-join { position: absolute; right: calc(1.6 * var(--u)); bottom: calc(6 * var(--u)); display: none; gap: calc(1.2 * var(--u)); align-items: center; background: #fff; color: #111; border: calc(.3 * var(--u)) solid #111; border-radius: calc(1.4 * var(--u)); padding: calc(1 * var(--u)) calc(1.4 * var(--u)) calc(1 * var(--u)) calc(1 * var(--u)); box-shadow: 0 calc(1 * var(--u)) calc(3 * var(--u)) rgba(0,0,0,.16); }
#q-join.on { display: flex; }
#q-join .q-qr { width: calc(15 * var(--u)); height: calc(15 * var(--u)); border: calc(.3 * var(--u)) solid #111; }
#q-join h4 { margin: 0; font-size: calc(2.1 * var(--u)); font-weight: 800; line-height: 1.1; }
#q-join p { margin: calc(.5 * var(--u)) 0 0; font-size: calc(1.2 * var(--u)); font-weight: 600; color: #555; line-height: 1.3; max-width: calc(17 * var(--u)); overflow-wrap: anywhere; }
#q-join p b { color: #111; font-size: calc(1.5 * var(--u)); }
`;
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs) => { const n = document.createElementNS(SVG, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

export class HostQuestions {
  // send: sends one message to the server. deck, dom: the slides and the domino row. slideEl: the slide's box.
  // state: gives the server's last game state (for the join code). mode: says what the screen is doing ('deck' on the plain slides).
  constructor({ send, deck, dom, slideEl, state, mode }) {
    Object.assign(this, { send, deck, dom, slideEl, state, mode });
    this.list = []; this.shown = null; this.origin = null; this.sent = new Map(); this.timer = null; this.tries = 0; this.lastQr = null;
    const st = el('style'); st.textContent = CSS; document.head.append(st);
    const ui = this.ui = el('div'); ui.id = 'q-ui';
    ui.innerHTML = `<svg id="q-mark"></svg><div id="q-join"><div class="q-qr"></div><div><h4>Scan to join in</h4><p class="q-url"></p><p><b class="q-in">0</b> in</p></div></div>
      <div id="q-badge"><i></i><span></span><small>Q</small></div><div id="q-toasts"></div><div id="q-cap"></div>
      <div id="q-panel"><div class="q-head"><span>Questions</span><small>Q closes</small></div><div id="q-list"></div>
        <div class="q-foot"><div class="q-qr"></div><div><b>Scan to join and ask.</b><br>Click a question to go to its slide. J shows this code on the slide.</div></div></div>`;
    document.body.append(ui);
    this.q = (s) => ui.querySelector(s);
    this.q('#q-badge').addEventListener('click', () => this.panel());
    setInterval(() => { ui.hidden = this.mode() !== 'deck'; }, 300); // none of this shows over the game show
  }
  get open() { return this.list.filter((q) => !q.done); }

  // ------------------------------------------------------------ what the server is told
  where() {
    const d = this.deck, s = d.slide; if (!s) return null;
    const kind = s.dominoes ? 'dominoes' : s.arena != null && d.step >= s.arena ? 'arena' : s.lab ? 'lab' : 'slide';
    const head = s.blocks && s.blocks.find((b) => /^<h\d/.test(b.html));
    let title = s.title || (head ? plain(head.html) : '');
    if (s.dominoes && s.dominoes[d.step]) title = s.dominoes[d.step].title;
    return { index: d.index, step: d.step, count: d.count, kind, title };
  }
  online() { this.sent.clear(); this.moved(); }
  // The deck has moved (or the link to the server came up).
  moved() {
    const w = this.where(); if (!w) return;
    this.send({ type: 'deck', ...w });
    this.ui.classList.toggle('brawl', w.kind === 'arena'); // on the Questions game the badge moves clear of the title
    const sh = this.shown;
    if (sh && (sh.index !== w.index || sh.step !== w.step)) this.unshow(); // the presenter has moved on from the question's slide
    clearTimeout(this.timer); this.tries = 0;
    this.timer = setTimeout(() => this.attempt(), this.deck.slide.lab ? 1300 : 500);
  }
  attempt() {
    if (this.shoot() === 'wait' && this.tries++ < 100) this.timer = setTimeout(() => this.attempt(), 300);
  }
  // A small picture of the slide as it stands, sent once per slide and step (and again only if it has changed).
  shoot() {
    const d = this.deck, s = d.slide, dom = this.dom, w = this.where();
    if (!s || !w || w.kind === 'arena') return 'skip';
    if (this.mode() !== 'deck' || document.hidden) return 'wait';
    const scale = Math.min(1, 1000 / innerWidth);
    let c;
    try {
      if (s.dominoes) {
        if (!dom.ready || !dom.visible || dom.lead || dom.anim || !dom.atRest()) return 'wait';
        dom.renderer.render(dom.scene, dom.camera); // drawn afresh, so the picture can be read back at once
        c = snapshot(dom.layer, scale, '#0c0c0e');
      } else {
        if (dom.visible || dom.lead) return 'wait';
        if (s.lab && !this.slideEl.querySelector('.lab canvas')) return 'wait';
        c = snapshot(this.slideEl, scale);
      }
      const jpeg = c.toDataURL('image/jpeg', 0.72), key = w.index + '-' + w.step, sig = jpeg.length + ':' + jpeg.slice(-64);
      if (this.sent.get(key) === sig) return 'same';
      this.sent.set(key, sig);
      this.send({ type: 'frame', index: w.index, step: w.step, title: w.title, jpeg });
      return 'sent';
    } catch { return 'skip'; }
  }

  // ------------------------------------------------------------ what the server says
  msg(m) {
    if (!m || m.type !== 'asks') return false;
    this.list = m.list || [];
    if (this.shown) { const still = this.list.find((q) => q.id === this.shown.id); if (still) this.shown = still; else this.unshow(); }
    this.paint();
    if (m.fresh != null) { const q = this.list.find((x) => x.id === m.fresh); if (q) this.toast(q); }
    return true;
  }
  where2(q) { return 'Slide ' + (q.index + 1); }
  toast(q) {
    const box = this.q('#q-toasts'), t = el('div', 'q-toast');
    const who = el('div', 'q-who', q.name + ' '); who.append(el('span', '', '· ' + this.where2(q)));
    t.append(who, el('div', 'q-text', q.text));
    t.addEventListener('click', () => { t.remove(); const live = this.list.find((x) => x.id === q.id); if (live) this.show(live); });
    box.append(t); while (box.children.length > 3) box.firstChild.remove();
    requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('in')));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 600); }, 6500);
  }
  hush() { this.q('#q-toasts').textContent = ''; } // the queue or a question is on show: the notes at the side have done their job
  // The corner count, the queue, and the join code. Called whenever any of them may have changed.
  paint() {
    const open = this.open, badge = this.q('#q-badge');
    badge.classList.toggle('on', open.length > 0);
    badge.children[1].textContent = open.length === 1 ? '1 question' : open.length + ' questions';
    const s = this.state() || {};
    if (s.qrSvg !== this.lastQr) { this.lastQr = s.qrSvg; for (const b of this.ui.querySelectorAll('.q-qr')) b.innerHTML = s.qrSvg || ''; } // the server draws this picture
    this.q('.q-url').textContent = (s.joinUrl || '').replace(/^https?:\/\//, '');
    this.q('.q-in').textContent = s.playerCount || 0;
    this.q('.q-head span').textContent = open.length ? `Questions (${open.length})` : 'Questions';
    const box = this.q('#q-list'); box.textContent = '';
    const rows = [...open, ...this.list.filter((q) => q.done)];
    if (!rows.length) box.append(el('div', 'q-none', 'No questions yet. Phones that have scanned in can ask one from any slide, and pin it to the part they mean.'));
    rows.forEach((q, i) => {
      const row = el('div', 'q-item' + (q.done ? ' done' : '') + (this.shown && this.shown.id === q.id ? ' now' : ''));
      const body = el('div', 'q-body'), who = el('div', 'q-who', q.name + ' ');
      who.append(el('span', '', '· ' + this.where2(q) + (q.mark ? ' · pinned' : '') + (q.done ? ' · answered' : '')));
      body.append(who, el('div', 'q-text', q.text));
      const acts = el('div', 'q-acts');
      const tick = el('button', '', q.done ? '↺' : '✓'); tick.title = q.done ? 'Put it back in the queue' : 'Mark it answered';
      tick.addEventListener('click', (e) => { e.stopPropagation(); this.send({ type: 'q', act: q.done ? 'open' : 'done', id: q.id }); });
      const gone = el('button', '', '✕'); gone.title = 'Remove it';
      gone.addEventListener('click', (e) => { e.stopPropagation(); this.send({ type: 'q', act: 'remove', id: q.id }); });
      acts.append(tick, gone);
      row.append(el('div', 'q-n', q.done ? '✓' : String(i + 1)), body, acts);
      row.addEventListener('click', () => this.show(q));
      box.append(row);
    });
    this.paintShown();
  }

  // ------------------------------------------------------------ the queue, and one question on its slide
  panel(on = !this.q('#q-panel').classList.contains('on')) { this.q('#q-panel').classList.toggle('on', on); if (on) { this.hush(); this.paint(); } }
  join(on = !this.q('#q-join').classList.contains('on')) { this.q('#q-join').classList.toggle('on', on); if (on) this.paint(); }
  show(q) {
    const d = this.deck; if (q.index < 0 || q.index >= d.count) return;
    if (!this.shown) this.origin = { index: d.index, step: d.step };
    this.shown = q; this.panel(false); this.hush();
    const step = Math.min(q.step, d.slides[q.index].steps);
    if (d.index !== q.index || d.step !== step) { this.shown = { ...q, step }; d.go(q.index, step); }
    this.paint();
  }
  unshow() { this.shown = null; this.origin = null; this.paintShown(); }
  back() { // to the slide the presenter was on before looking at questions
    const o = this.origin, d = this.deck; this.unshow();
    if (o && (o.index !== d.index || o.step !== d.step)) d.go(o.index, o.step);
  }
  answered() {
    const q = this.shown; if (!q) return;
    this.send({ type: 'q', act: 'done', id: q.id });
    const next = this.open.find((x) => x.id !== q.id);
    if (next) this.show(next); else this.back();
  }
  paintShown() {
    const q = this.shown, cap = this.q('#q-cap'), mark = this.q('#q-mark');
    cap.classList.toggle('on', !!q); mark.textContent = '';
    if (!q) return;
    cap.textContent = '';
    const who = el('div', 'q-who', q.name + ' '); who.append(el('span', '', 'asks'));
    const btns = el('div', 'q-btns');
    const add = (text, key, fn, cls = '') => { const b = el('button', cls, text); if (key) b.append(el('kbd', '', key)); b.addEventListener('click', fn); btns.append(b); };
    const more = this.open.filter((x) => x.id !== q.id).length, o = this.origin;
    add(q.done ? 'Answered' : more ? 'Answered, next question' : 'Answered', 'A', () => this.answered(), 'main');
    if (o && (o.index !== this.deck.index || o.step !== this.deck.step)) add('Back to slide ' + (o.index + 1), '', () => this.back());
    add('Hide', 'Esc', () => this.unshow());
    cap.append(who, el('div', 'q-text', q.text), btns);
    // the asker's pin or circle, drawn where they put it on the slide's picture
    const W = innerWidth, H = innerHeight, u = Math.min(W / 100, H / 56.2), k = q.mark;
    mark.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (k && k.path) {
      const pts = []; for (let i = 0; i + 1 < k.path.length; i += 2) pts.push((k.path[i] * W).toFixed(1) + ',' + (k.path[i + 1] * H).toFixed(1));
      for (const [col, wide] of [['#fff', 1.15], ['#FF8C28', 0.6]]) mark.append(svg('polyline', { points: pts.join(' '), fill: 'none', stroke: col, 'stroke-width': u * wide, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    } else if (k) {
      const x = k.x * W, y = k.y * H, g = svg('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(u / 10).toFixed(3)})` });
      g.append(svg('circle', { class: 'ring', r: 14, fill: 'none', stroke: '#FF8C28', 'stroke-width': 4 }));
      g.append(svg('path', { d: 'M0 0C-5-12-17-20-17-33a17 17 0 0 1 34 0C17-20 5-12 0 0Z', fill: '#FF8C28', stroke: '#fff', 'stroke-width': 3.5, 'stroke-linejoin': 'round' }));
      g.append(svg('circle', { cy: -33, r: 6.5, fill: '#fff' }));
      mark.append(g);
    }
  }
  // A key press on the plain slides. Returns true if it was one of these.
  key(k) {
    if (k === 'q' || k === 'Q') { this.panel(); return true; }
    if (k === 'j' || k === 'J') { this.join(); return true; }
    if (k === 'Escape') { if (this.shown) this.unshow(); else if (this.q('#q-panel').classList.contains('on')) this.panel(false); else if (this.q('#q-join').classList.contains('on')) this.join(false); else return false; return true; }
    if ((k === 'a' || k === 'A') && this.shown) { this.answered(); return true; }
    return false;
  }
}
