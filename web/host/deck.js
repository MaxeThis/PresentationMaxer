// A plain click-through deck, read from deck/slides.md.
// Slides are split by a line of three dashes. Extra commands, one per line:
//   ::pause                       what follows waits for the next click
//   ::popup Title | Body | 10     a Mac-style alert, top right, on the next click (the number sets the battery level drawn);
//                                 the click after it, or a click on its X, fades it away
//   ::show                        the click after this slide's last step starts the game show
//   ::dominoes [place]            this slide is a row of dominoes (with a place named, the row stands there); each list line after it, `Title | note`, is one domino,
//                                 smallest first. Each click fells one; the last falls on the camera and the next slide follows
//   ::lab refraction | curing | xray | slob | pan | dive     an example you can play with fills the slide under its title (see labs.js);
//                                 `::lab pan full` gives it the whole screen, edge to edge, with the title laid over it
//   ::title Dentistry                this slide opens the deck: its heading large on a dark picture, with this line under it
//   ::by Name                        and a name below that
//   ::end                         the last slide: its heading alone, thick and white, on a black screen
//   ::arena                       while this slide is up, the room plays Biofilm Brawl on their phones and the board shows here
//                                 (after a ::pause, it waits for that click)
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/`(.+?)`/g, '<code>$1</code>');
const DIVE_STOPS = 7; // how many places "Into the tooth" rests at (STOPS in dive.js)
const LIST = /^(\s*)([-*]|\d+\.)\s+(.*)$/;

function parseSlide(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const blocks = [], popups = [];
  let step = 0, show = false, i = 0, m, dominoes = null, title = '', arena = null, setting = '', lab = '', full = false, cover = null, end = false;
  const push = (html) => blocks.push({ html, step });
  while (i < lines.length) {
    const ln = lines[i];
    if (!ln.trim()) { i++; continue; }
    if ((m = ln.match(/^::(\w+)\s*(.*)$/))) {
      if (m[1] === 'pause') step++;
      else if (m[1] === 'popup') { step++; const [title = '', body = '', pct = ''] = m[2].split('|').map((s) => s.trim()); popups.push({ step, title, body, pct }); }
      else if (m[1] === 'show') show = true;
      else if (m[1] === 'dominoes') { dominoes = []; setting = m[2].trim().toLowerCase(); } // (a place named after it stands the row there)
      else if (m[1] === 'arena') arena = step; // the Questions game starts at this step
      else if (m[1] === 'lab') { const [n = '', way] = m[2].trim().toLowerCase().split(/\s+/); lab = n; full = way === 'full'; }
      else if (m[1] === 'end') end = true;
      else if (m[1] === 'title') cover = { ...cover, sub: m[2].trim() };
      else if (m[1] === 'by') cover = { ...cover, by: m[2].split('//')[0].trim() };
      i++; continue;
    }
    if (dominoes && (m = ln.match(LIST))) { const [t = '', sub = ''] = m[3].split('|').map((s) => s.trim()); if (t) dominoes.push({ title: t, sub }); i++; continue; }
    if ((m = ln.match(/^(#{1,3})\s+(.*)$/))) { if (!title) title = m[2].replace(/[*`]/g, ''); push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); i++; continue; }
    if ((m = ln.match(/^!\[(.*?)\]\((.+?)\)\s*$/))) {
      const url = /^(https?:|\/)/.test(m[2]) ? m[2] : '/deck/' + m[2];
      push(`<p><img alt="${esc(m[1])}" src="${esc(url)}"></p>`); i++; continue;
    }
    if (/^\s*\|/.test(ln)) {
      let html = '<table>', row = 0;
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) { const tag = row === 0 ? 'th' : 'td'; html += '<tr>' + cells.map((c) => `<${tag}>${inline(c)}</${tag}>`).join('') + '</tr>'; row++; }
        i++;
      }
      push(html + '</table>'); continue;
    }
    if (LIST.test(ln)) {
      const tag = /^\s*\d+\./.test(ln) ? 'ol' : 'ul';
      let html = `<${tag}>`, nested = false, first = true;
      while (i < lines.length && (m = lines[i].match(LIST))) {
        const deep = m[1].length >= 2 && !first;
        if (deep && !nested) { html += '<ul>'; nested = true; }
        if (!deep && nested) { html += '</ul>'; nested = false; }
        if (!deep && !first) html += '</li>';
        html += deep ? `<li>${inline(m[3])}</li>` : `<li>${inline(m[3])}`;
        first = false; i++;
      }
      push(html + (nested ? '</ul>' : '') + `</li></${tag}>`); continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(::|#{1,3}\s|\s*\||!\[)/.test(lines[i]) && !LIST.test(lines[i])) para.push(lines[i++].trim());
    push(`<p>${inline(para.join(' '))}</p>`);
  }
  if (dominoes && dominoes.length) return { blocks, popups: [], steps: dominoes.length - 1, show: false, dominoes, title, setting };
  return { blocks, popups, steps: step, show, arena, lab, full, cover, end };
}

export class Deck {
  constructor(el) {
    this.el = el; this.slides = []; this.index = 0; this.step = 0; this.showIndex = -1;
    this.note = document.createElement('div'); this.note.className = 'notif'; el.parentElement.append(this.note);
    this.shown = null; this._nt = null; this.onChange = null; this.lab = null; this.warm = new Map();
  }
  async load(url = '/deck/slides.md') {
    const text = await fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '# No slides yet\n\nAdd them to deck/slides.md'));
    this.slides = text.split(/^---\s*$/m).map(parseSlide).filter((s) => s.blocks.length || s.popups.length);
    for (const s of this.slides) if (s.lab === 'dive') s.steps = DIVE_STOPS - 1; // (a press for each one after the first)
    this.showIndex = this.slides.findIndex((s) => s.show);
    const n = parseInt(location.hash.slice(1), 10);
    this.go(Number.isFinite(n) ? n - 1 : 0);
  }
  get count() { return this.slides.length; }
  get slide() { return this.slides[this.index]; }
  go(i, step = 0) {
    this.index = Math.max(0, Math.min(this.count - 1, i)); this.step = step;
    history.replaceState(null, '', '#' + (this.index + 1));
    this.render();
  }
  // What the click did: 'step', 'slide', 'show' (start the game) or 'end'.
  next() {
    const s = this.slide;
    if (this.step < s.steps) { this.step++; this.render(); return 'step'; }
    if (s.show) return 'show';
    if (s.dominoes) return 'crash';
    if (this.index >= this.count - 1) return 'end';
    this.go(this.index + 1); return 'slide';
  }
  prev() {
    if (this.step > 0) { this.step--; this.render(); return; }
    if (this.index > 0) this.go(this.index - 1, this.slides[this.index - 1].steps);
  }
  render() {
    const s = this.slide; if (!s) return;
    if (this.lab && this.lab.step && this.up === s) { this.lab.step(this.step); if (this.onChange) this.onChange(s, this.step); return; } // an example that goes by steps moves on where it stands
    if (this.lab) { this.lab.destroy(); this.lab = null; } this.up = s;
    if (s.dominoes) { this.setPopup(null); this.el.classList.remove('full', 'cover', 'ending'); document.body.classList.remove('ended'); this.el.innerHTML = ''; if (this.onChange) this.onChange(s, this.step); return; } // the 3D row draws this slide
    let html = s.blocks.map((b) => `<div class="blk${b.step > this.step ? ' hidden-step' : ''}">${b.html}</div>`).join('');
    this.setPopup(s.popups.find((q) => q.step === this.step) || null); this.el.classList.toggle('full', !!(s.lab && s.full)); this.el.classList.toggle('cover', !!s.cover); this.el.classList.toggle('ending', s.end); document.body.classList.toggle('ended', s.end);
    if (s.cover) html = `<div class="cv-pic"></div><div class="cv-words">${html}${s.cover.sub ? `<p class="cv-sub">${inline(s.cover.sub)}</p>` : ''}${s.cover.by ? `<p class="cv-by">${inline(s.cover.by)}</p>` : ''}</div>`;
    html += `<div class="pageno">${this.index + 1}</div>`;
    const was = s.lab === 'dive' && this.el.querySelector('.cv-pic') ? [...this.el.children].map((c) => c.cloneNode(true)) : null; // from the title straight into the tooth: the stripe wipes it away (dive.js)
    this.el.innerHTML = html;
    if (s.lab) { // an example to play with: it fills the slide under the title
      const w = this.warm.get(s);
      if (w) { this.warm.delete(s); this.el.append(w.box); this.lab = w.lab; w.at.remove(); if (w.lab.step) w.lab.step(this.step, true); } // it has been made already, out of sight
      else { const box = document.createElement('div'); box.className = s.full ? 'lab whole' : 'lab'; this.el.append(box); import('./labs.js').then((L) => { if (box.isConnected) { this.lab = L.mountLab(box, s.lab); if (this.lab.step) this.lab.step(this.step, true); } }); }
    }
    if (was) { const g = document.createElement('div'); g.className = 'cover cv-going'; g.append(...was); this.el.append(g); setTimeout(() => g.remove(), 9000); }
    if (this.onChange) this.onChange(s, this.step);
  }
  // Make the slow examples ready while earlier slides are up, one at a time, the nearest first. Each is mounted under the slide, unseen
  // and the size it will be; it draws a few frames there, so the graphics card has it all, and then rests until its slide comes.
  async ahead(idle) {
    const L = await import('./labs.js'); if (this._ahead) return; this._ahead = true;
    try {
      for (;;) {
        const s = this.slides.find((q, i) => i > this.index && q.lab && L.slow(q.lab) && !this.warm.has(q)); if (!s) break;
        await idle(); if (this.slides.indexOf(s) <= this.index) continue;
        const at = this.el.cloneNode(false); at.removeAttribute('id'); at.className = 'inner warming' + (s.full ? ' full' : ''); at.style.cssText += ';position:absolute;inset:0;visibility:hidden;pointer-events:none;z-index:-1'; const box = document.createElement('div'); box.className = s.full ? 'lab whole' : 'lab'; at.append(box); this.el.parentElement.append(at);
        this.warm.set(s, { box, at, lab: L.mountLab(box, s.lab) }); await new Promise((r) => setTimeout(r, 1500));
      }
    } finally { this._ahead = false; }
  }
  // The alert lives outside the slide's text so it can slide in and fade out on its own.
  setPopup(p) {
    if (p === this.shown) return;
    clearTimeout(this._nt);
    const n = this.note;
    const bring = () => {
      if (!p) return;
      const pct = parseFloat(p.pct), level = Number.isFinite(pct) ? Math.max(1.6, (Math.min(100, pct) / 100) * 27) : 0;
      const colour = pct <= 20 ? '#ff3b30' : '#34c759';
      n.innerHTML = `<button class="close" aria-label="Close"><svg viewBox="0 0 11 11"><path d="M1.5 1.5l8 8M9.500 1.5l-8 8" stroke="rgba(0,0,0,.62)" stroke-width="1.5" stroke-linecap="round"/></svg></button>
        <div class="ico"><svg viewBox="2 9 42 28"><rect x="5" y="14.500" width="33" height="17" rx="5" fill="none" stroke="rgba(0,0,0,.42)" stroke-width="1.600"/><path d="M40 20v6c1.700-.5 2.500-1.700 2.500-3s-.8-2.500-2.500-3z" fill="rgba(0,0,0,.42)"/>${level ? `<rect x="8" y="17.500" width="${level.toFixed(1)}" height="11" rx="2.200" fill="${colour}"/>` : ''}</svg></div>
        <div class="txt"><div class="row"><b>${inline(p.title)}</b><span class="when">now</span></div><p>${inline(p.body)}</p></div>`;
      n.classList.remove('out'); void n.offsetWidth; n.classList.add('in');
    };
    if (this.shown) { n.classList.remove('in'); n.classList.add('out'); this._nt = setTimeout(bring, 420); } else bring();
    this.shown = p;
  }
  dismissPopup() { this.setPopup(null); }
}
