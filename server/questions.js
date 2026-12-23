// Questions from the room, for the plain slides.
// The presenter's screen says which slide is up and sends a small picture of each one it has shown.
// A phone that has joined can then ask a question: some text, the slide it is about, and an optional
// pin or circle on that slide's picture. The questions queue up for the presenter's screen.
//
// Messages (all plain objects):
//   host  -> { type: 'deck', index, step, count, kind, title }        the slide on show
//   host  -> { type: 'frame', index, step, title, jpeg }              a picture of it (a data: URL)
//   host  -> { type: 'q', act: 'done' | 'open' | 'remove' | 'clear', id }
//   phone -> { type: 'ask', text, index, step, mark }                 mark: null, { x, y } or { path: [x, y, ...] }, all 0 to 1
//   -> host   { type: 'asks', list, fresh }                           the whole queue; fresh is the id of one that just came in
//   -> phone  { type: 'deck', deck, frames }                          frames: [index, step, version, title] for each picture
//   -> phone  { type: 'mine', list, note }                            this phone's own questions
import crypto from 'node:crypto';

const MAX_TEXT = 240, MAX_FRAMES = 400, MAX_FRAME_BYTES = 700 * 1024, MAX_QUEUE = 500, GAP_MS = 6000;
export const ASK_POINTS = 200; // what an answered question is worth

const num = (v, lo, hi) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : lo);
const unit = (v) => Math.round(num(v, 0, 1) * 1000) / 1000;

export function createQuestions({ sockets, players, send, award }) {
  let deck = null;                 // { index, step, count, kind, title }
  const frames = new Map();        // "index-step" -> { index, step, title, v, hash, buf }
  const queue = [];                // { id, pid, name, text, index, step, mark, at, done }
  const lastAsk = new Map();       // pid -> time of the last question
  let nextId = 1;

  const frameList = () => [...frames.values()].sort((a, b) => a.index - b.index || a.step - b.step).map((f) => [f.index, f.step, f.v, f.title]);
  const toHosts = (fresh = null) => { for (const s of sockets) if (s.role === 'host') send(s, { type: 'asks', list: queue, fresh }); };
  const toPhones = () => { const m = { type: 'deck', deck, frames: frameList() }; for (const s of sockets) if (s.role !== 'host') send(s, m); };
  const mine = (pid) => queue.filter((q) => q.pid === pid).map(({ id, text, index, step, done }) => ({ id, text, index, step, done }));
  const tell = (pid, note = '') => { for (const s of sockets) if (s.pid === pid) send(s, { type: 'mine', list: mine(pid), note }); };

  // A socket has just connected, or a phone has just joined: say what there is.
  function hello(sock) {
    if (sock.role === 'host') send(sock, { type: 'asks', list: queue, fresh: null });
    else { send(sock, { type: 'deck', deck, frames: frameList() }); if (sock.pid) send(sock, { type: 'mine', list: mine(sock.pid), note: '' }); }
  }

  function hostMessage(m) {
    if (m.type === 'deck') {
      deck = { index: num(m.index, 0, 9999) | 0, step: num(m.step, 0, 999) | 0, count: num(m.count, 0, 9999) | 0, kind: String(m.kind || 'slide').slice(0, 12), title: String(m.title || '').slice(0, 120) };
      toPhones(); return true;
    }
    if (m.type === 'frame') {
      const hit = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(m.jpeg || ''));
      if (!hit) return true;
      const buf = Buffer.from(hit[1], 'base64');
      if (!buf.length || buf.length > MAX_FRAME_BYTES) return true;
      const index = num(m.index, 0, 9999) | 0, step = num(m.step, 0, 999) | 0, key = index + '-' + step, old = frames.get(key);
      const hash = crypto.createHash('md5').update(buf).digest('hex');
      if (old && old.hash === hash) return true; // the same picture again
      if (!old && frames.size >= MAX_FRAMES) return true;
      frames.set(key, { index, step, title: String(m.title || '').slice(0, 120), v: old ? old.v + 1 : 1, hash, buf });
      toPhones(); return true;
    }
    if (m.type === 'q') {
      if (m.act === 'clear') { queue.length = 0; toHosts(); for (const s of sockets) if (s.role !== 'host' && s.pid) send(s, { type: 'mine', list: [], note: '' }); return true; }
      const i = queue.findIndex((q) => q.id === m.id); if (i < 0) return true;
      const q = queue[i];
      if (m.act === 'done' && !q.done) { q.done = true; if (!q.paid) { q.paid = true; award(q.pid, ASK_POINTS); } }
      else if (m.act === 'open') q.done = false;
      else if (m.act === 'remove') queue.splice(i, 1);
      toHosts(); tell(q.pid); return true;
    }
    return false;
  }

  function playerMessage(sock, m) {
    if (m.type !== 'ask') return false;
    const p = players.get(sock.pid); if (!p) return true;
    const text = (typeof m.text === 'string' ? m.text : '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
    if (text.length < 2) { tell(p.pid, 'Type your question first.'); return true; }
    const now = Date.now();
    if (now - (lastAsk.get(p.pid) || 0) < GAP_MS) { tell(p.pid, 'One moment. You can send another in a few seconds.'); return true; }
    if (queue.length >= MAX_QUEUE) { tell(p.pid, 'The queue is full for now.'); return true; }
    lastAsk.set(p.pid, now);
    let index = num(m.index, 0, 9999) | 0, step = num(m.step, 0, 999) | 0, mark = null;
    const f = frames.get(index + '-' + step);
    if (!f && deck) { index = deck.index; step = deck.step; } // no picture of that one: file it under the slide on show
    const k = m.mark;
    if (f && k && typeof k === 'object') {
      if (Array.isArray(k.path) && k.path.length >= 4) mark = { path: k.path.slice(0, 160).map(unit) };
      else if (k.x != null && k.y != null) mark = { x: unit(k.x), y: unit(k.y) };
    }
    const q = { id: nextId++, pid: p.pid, name: p.name, text, index, step, mark, at: now, done: false, title: f ? f.title : deck ? deck.title : '' };
    queue.push(q);
    toHosts(q.id); tell(p.pid, 'Sent. It is in the queue.');
    return true;
  }

  // GET /frame/3-1 : the picture of slide 4 (counting from 0), step 1.
  function frame(req, res) {
    const f = frames.get(String(req.params.key || ''));
    if (!f) return res.status(404).end();
    res.set('Content-Type', 'image/jpeg').set('Cache-Control', req.query.v ? 'public, max-age=86400, immutable' : 'no-cache').send(f.buf);
  }

  return { hello, hostMessage, playerMessage, frame, get deck() { return deck; } };
}
