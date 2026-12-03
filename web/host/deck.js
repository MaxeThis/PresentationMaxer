// A plain click-through deck, read from deck/slides.md.
// Slides are split by a line of three dashes. Extra commands, one per line:
//   ::pause                       what follows waits for the next click
//   ::popup Title | Body | 10     a Mac-style alert, top right, on the next click (the number sets the battery level drawn);
//                                 the click after it, or a click on its X, fades it away
//   ::show                        the click after this slide's last step starts the game show
//   ::dominoes [baltimore]        this slide is a row of dominoes (with a place named, the row stands there); each list line after it, `Title | note`, is one domino,
//                                 smallest first. Each click fells one; the last falls on the camera and the next slide follows
//   ::arena                       while this slide is up, the room plays Biofilm Brawl on their phones and the board shows here
//                                 (after a ::pause, it waits for that click)
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/`(.+?)`/g, '<code>$1</code>');
const LIST = /^(\s*)([-*]|\d+\.)\s+(.*)$/;

function parseSlide(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const blocks = [], popups = [];
  let step = 0, show = false, i = 0, m, dominoes = null, title = '', arena = null, setting = '';
  const push = (html) => blocks.push({ html, step });
  while (i < lines.length) {
    const ln = lines[i];
    if (!ln.trim()) { i++; continue; }
    if ((m = ln.match(/^::(\w+)\s*(.*)$/))) {
      if (m[1] === 'pause') step++;
      else if (m[1] === 'popup') { step++; const [title = '', body = '', pct = ''] = m[2].split('|').map((s) => s.trim()); popups.push({ step, title, body, pct }); }
      else if (m[1] === 'show') show = true;
      else if (m[1] === 'dominoes') { dominoes = []; setting = m[2].trim().toLowerCase(); } // (`::dominoes baltimore` stands the row in that place)
      else if (m[1] === 'arena') arena = step; // the Questions game starts at this step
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
  return { blocks, popups, steps: step, show, arena };
}

export class Deck {
  constructor(el) {
    this.el = el; this.slides = []; this.index = 0; this.step = 0; this.showIndex = -1;
    this.note = document.createElement('div'); this.note.className = 'notif'; el.parentElement.append(this.note);
    this.shown = null; this._nt = null; this.onChange = null;
  }
  async load(url = '/deck/slides.md') {
    const text = await fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '# No slides yet\n\nAdd them to deck/slides.md'));
    this.slides = text.split(/^---\s*$/m).map(parseSlide).filter((s) => s.blocks.length || s.popups.length);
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
    if (s.dominoes) { this.setPopup(null); this.el.innerHTML = ''; if (this.onChange) this.onChange(s, this.step); return; } // the 3D row draws this slide
    let html = s.blocks.map((b) => `<div class="blk${b.step > this.step ? ' hidden-step' : ''}">${b.html}</div>`).join('');
    this.setPopup(s.popups.find((q) => q.step === this.step) || null);
    html += `<div class="pageno">${this.index + 1}</div>`;
    this.el.innerHTML = html;
    if (this.onChange) this.onChange(s, this.step);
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
