// The presenter's phone remote, on the presenter's screen.
// This file:
//   shows the code to scan, in the corner of the first slide until the first click (not over a `::title` slide), and whenever P is pressed
//     (P again swaps to the internet link when there is one, then hides it; Shift+P unpairs every phone);
//   tells the server where the deck is, so the phone can show it;
//   does what the phone asks: next, back, jump to a slide, undo, skip the game.
// The server pairs the phone and passes the messages (server/remote.js). The phone's page is web/remote/index.html.
const CSS = `
#r-ui { position: fixed; inset: 0; z-index: 21; pointer-events: none; font-family: 'Outfit', system-ui, sans-serif; --u: min(1vw, 1.78vh); --orange: #FF8C28; }
#r-card { position: absolute; right: calc(1.6 * var(--u)); bottom: calc(1.6 * var(--u)); display: flex; align-items: center; gap: calc(1.3 * var(--u)); width: calc(35 * var(--u));
  padding: calc(1.2 * var(--u)); border-radius: calc(1.6 * var(--u)); background: #0c0c0e; color: #fff; box-shadow: 0 calc(1 * var(--u)) calc(4 * var(--u)) rgba(0,0,0,.35), 0 0 0 1px rgba(255,255,255,.14);
  opacity: 0; visibility: hidden; transform: translateY(calc(2 * var(--u))); transition: transform .35s cubic-bezier(.2,.9,.2,1), opacity .25s, visibility 0s .35s; }
#r-card.on { opacity: 1; visibility: visible; transform: none; transition: transform .35s cubic-bezier(.2,.9,.2,1), opacity .25s; }
#r-card .r-qr { flex: none; width: calc(12 * var(--u)); height: calc(12 * var(--u)); background: #fff; border-radius: calc(.8 * var(--u)); padding: calc(.5 * var(--u)); }
#r-card .r-qr svg { display: block; width: 100%; height: 100%; }
#r-card h4 { margin: 0; font-size: calc(1.75 * var(--u)); font-weight: 800; line-height: 1.1; }
#r-card small { display: block; font-size: calc(.95 * var(--u)); font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--orange); margin-bottom: calc(.3 * var(--u)); }
#r-card p { margin: calc(.5 * var(--u)) 0 0; font-size: calc(1.12 * var(--u)); line-height: 1.3; color: rgba(255,255,255,.72); }
#r-card p.r-url { color: #fff; font-weight: 600; word-break: break-all; }
#r-pill { position: absolute; right: calc(1.6 * var(--u)); bottom: calc(1.6 * var(--u)); padding: calc(.6 * var(--u)) calc(1.3 * var(--u)); border-radius: 99px; background: #0c0c0e; color: #fff; font-weight: 800;
  font-size: calc(1.3 * var(--u)); opacity: 0; transform: translateY(calc(1 * var(--u))); transition: opacity .3s, transform .3s; }
#r-pill.on { opacity: 1; transform: none; }
#r-card.on ~ #r-pill { bottom: calc(17.2 * var(--u)); } /* above the card, not over it */
#r-pill i { display: inline-block; width: calc(.8 * var(--u)); height: calc(.8 * var(--u)); border-radius: 50%; background: #37e08a; margin-right: calc(.6 * var(--u)); }
`;
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.trim(); };

export class HostRemote {
  // send: sends one message to the server. deck, dom: the slides and the domino row. mode, state: what the screen is doing
  // and the server's last game state. next, back, skipGame: the same moves the keys make.
  constructor({ send, deck, dom, mode, state, next, back, skipGame }) {
    Object.assign(this, { send, deck, dom, mode, state, next, back, skipGame });
    this.info = null; this.view = 'off'; this.auto = false; this.stack = []; this.lastKey = ''; this.started = false; this.pillTimer = null;
    const st = el('style'); st.textContent = CSS; document.head.append(st);
    const ui = this.ui = el('div'); ui.id = 'r-ui';
    const card = this.card = el('div'); card.id = 'r-card';
    this.qr = el('div', 'r-qr'); const txt = el('div');
    this.kind = el('small'); this.head = el('h4', '', 'Scan to drive the slides'); this.url = el('p', 'r-url'); this.hint = el('p');
    txt.append(this.kind, this.head, this.url, this.hint); card.append(this.qr, txt);
    this.pill = el('div'); this.pill.id = 'r-pill';
    ui.append(card, this.pill); document.body.append(ui);
    setInterval(() => { ui.hidden = this.mode() !== 'deck'; this.tell(); }, 250);
  }
  // ------------------------------------------------------------ the code to scan
  // 'off', 'wifi' (the room's network) or 'net' (the link from outside, when there is one).
  set(view, auto = false) { this.view = view; this.auto = auto; this.paint(); }
  paint() {
    const i = this.info, v = this.view === 'net' && !(i && i.net) ? 'wifi' : this.view, on = v !== 'off' && !!i;
    this.card.classList.toggle('on', on);
    if (!on) return;
    const pick = v === 'net' ? i.net : i.wifi;
    if (this.shownQr !== pick.qr) { this.qr.innerHTML = pick.qr; this.shownQr = pick.qr; } // (drawn by the server from its own address)
    this.kind.textContent = 'Presenter remote' + (v === 'net' ? ' · internet link' : '');
    this.url.textContent = pick.url.replace(/^https?:\/\//, '') + '/remote';
    this.hint.textContent = (v === 'wifi' ? 'Your phone must be on this Wi-Fi. ' : '') + 'The code works once. ' + (v === 'wifi' && i.net ? 'P again for the internet link.' : 'P hides this.');
  }
  flash(text) {
    this.pill.textContent = ''; this.pill.append(el('i'), text); this.pill.classList.add('on');
    clearTimeout(this.pillTimer); this.pillTimer = setTimeout(() => this.pill.classList.remove('on'), 3200);
  }
  key(k, shift) {
    if (k !== 'p' && k !== 'P') return false;
    if (shift) { this.send({ type: 'remote', act: 'forget' }); this.stack.length = 0; this.flash('Every phone is unpaired'); this.set('wifi'); return true; }
    this.set(this.view === 'off' ? 'wifi' : this.view === 'wifi' && this.info && this.info.net ? 'net' : 'off');
    return true;
  }
  // ------------------------------------------------------------ the server
  online() { this.lastKey = ''; this.tell(); }
  msg(m) {
    if (m.type === 'remote') {
      const first = !this.info; this.info = m;
      if (m.fresh) { this.set('off'); this.flash('Remote paired'); }
      else if (first && !this.started && m.live === 0 && this.deck.index === 0 && this.deck.step === 0 && !(this.deck.slide && this.deck.slide.cover)) this.set('wifi', true); // at the start, offer it
      else if (this.auto && m.live > 0) this.set('off'); // a phone paired earlier has come back
      else this.paint();
      return true;
    }
    if (m.type === 'rc') { this.run(m); return true; }
    if (m.type === 'rask') { this.online(); return true; }
    return false;
  }
  // The deck has moved: the code offered at the start goes away with the first move.
  moved() { if (this.deck.index !== 0 || this.deck.step !== 0) { this.started = true; if (this.auto) this.set('off'); } this.tell(); }
  // ------------------------------------------------------------ what the phone is told
  running() { const st = this.state(); return this.mode() === 'show' && !!st && st.phase !== 'lobby'; } // the game itself, past its lobby
  tell() {
    const d = this.deck, s = d.slide; if (!s) return;
    if (this.running()) this.stack.length = 0; // nothing from before the game can be undone once it runs
    const st = this.state();
    const m = {
      type: 'rstate', index: d.index, step: d.step, steps: s.steps, count: d.count, mode: this.mode(), phase: st ? st.phase : '', canUndo: this.stack.length > 0,
      slides: d.slides.map((x) => {
        const head = x.blocks && x.blocks.find((b) => /^<h\d/.test(b.html));
        return { title: x.title || (head ? plain(head.html) : ''), steps: x.steps, kind: x.dominoes ? 'dominoes' : x.show ? 'show' : x.arena != null ? 'arena' : x.lab ? 'lab' : 'slide', parts: x.dominoes ? x.dominoes.map((p) => p.title) : null };
      }),
    };
    const key = JSON.stringify(m); if (key === this.lastKey) return;
    this.lastKey = key; this.send(m);
  }
  note(text) { this.send({ type: 'rnote', text }); }
  // ------------------------------------------------------------ what the phone asks for
  busy() { return this.mode() !== 'deck' || !!this.dom.lead; } // mid-move, or in the game show: no jumps
  run(m) {
    const d = this.deck, at = () => d.index + '.' + d.step + '.' + this.mode();
    if (this.mode() === 'leaving' && m.cmd !== 'next' && m.cmd !== 'skip') return; // on the way out of the game show: only a press to hurry it
    if (m.cmd === 'next') {
      const was = at(); this.next();
      if (at() !== was && !this.running()) { this.stack.push({ kind: 'step' }); if (this.stack.length > 60) this.stack.shift(); }
    } else if (m.cmd === 'back') {
      if (this.running()) { this.note('Back is off while the game runs.'); return; } // (a second back there restarts the game: laptop only)
      const top = this.stack[this.stack.length - 1]; if (top && top.kind === 'step') this.stack.pop();
      this.back();
    } else if (m.cmd === 'go') {
      if (this.busy()) { this.note(this.mode() === 'deck' ? 'Wait for the move to finish.' : 'No jumps during the game show.'); return; }
      if (!(m.index >= 0 && m.index < d.count)) return;
      const step = Math.max(0, Math.min(m.step | 0, d.slides[m.index].steps));
      if (m.index === d.index && step === d.step) return;
      this.stack.push({ kind: 'jump', index: d.index, step: d.step }); if (this.stack.length > 60) this.stack.shift();
      d.go(m.index, step);
    } else if (m.cmd === 'undo') {
      const e = this.stack[this.stack.length - 1]; if (!e) return;
      if (this.running()) { this.stack.length = 0; }
      else if (e.kind === 'step') { this.stack.pop(); this.back(); }
      else if (this.busy()) { this.note('Wait for the move to finish.'); return; }
      else { this.stack.pop(); d.go(e.index, e.step); }
    } else if (m.cmd === 'skip') this.skipGame();
    this.tell();
  }
}
