// The presenter's phone remote.
// The big screen shows a code. The first phone to scan it is paired: it gets a secret key, the code stops
// working, and from then on that phone can drive the slides from the page at /remote. Nothing else can.
// Paired keys are kept in a small file beside the project, so the phone stays paired when the server restarts.
//
// Sockets: /ws?role=remote&c=<code> pairs a phone; /ws?role=remote&k=<key> is a phone that is already paired.
// Messages (all plain objects):
//   -> phone  { type: 'paired', k }                         once, to a phone that has just scanned the code
//   phone ->  { type: 'rc', cmd: 'next' | 'back' | 'go' | 'undo' | 'skip', index, step }
//   -> host   { type: 'rc', cmd, index, step }              the same, passed on
//   host  ->  { type: 'rstate', ... }                       where the deck is, what it holds, whether undo can do anything
//   -> phone  { type: 'rstate', host, s }                   host: whether a big screen is open; s: the last rstate from it
//   host  ->  { type: 'rnote', text }                       a line for the phones (say, why a jump was refused)
//   host  ->  { type: 'remote', act: 'forget' }             unpair every phone
//   -> host   { type: 'rask' }                              send the rstate again
//   -> host   { type: 'remote', wifi, net, paired, live, fresh }   wifi, net: { url, link, qr } to scan; fresh: a phone has just paired
import crypto from 'node:crypto';
import fs from 'node:fs';
import QRCode from 'qrcode';

const MAX_KEYS = 5;
const rand = (n) => crypto.randomBytes(n).toString('base64url');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// file: where the paired keys are kept. urls: gives { wifi, net }, the addresses a phone can reach this server at
// (net is null when there is no link from outside this network).
export function createRemote({ sockets, send, file, urls }) {
  let code = rand(9), keys = [], last = null, info = null, building = 0, seq = 0;
  try { const k = JSON.parse(fs.readFileSync(file, 'utf8')); if (Array.isArray(k)) keys = k.filter((x) => typeof x === 'string' && x.length >= 20).slice(-MAX_KEYS); } catch { /* none yet */ }
  const save = () => { try { fs.writeFileSync(file, JSON.stringify(keys), { mode: 0o600 }); } catch (e) { console.warn('  Could not save the paired remotes:', e.message); } };

  const hosts = () => [...sockets].filter((s) => s.role === 'host');
  const phones = () => [...sockets].filter((s) => s.role === 'remote');
  // With two presenter screens open, the phone drives the one opened last, so one press never counts twice.
  const lead = () => hosts().reduce((a, b) => (!a || (b.rseq || 0) > (a.rseq || 0) ? b : a), null);
  const toPhones = () => { const m = { type: 'rstate', host: hosts().length > 0, s: last }; for (const s of phones()) send(s, m); };
  const toHosts = (fresh = false) => { if (info) for (const s of hosts()) send(s, { type: 'remote', ...info, paired: keys.length, live: phones().length, fresh }); };

  // The codes to scan. They are drawn again whenever the pairing code or an address changes.
  async function refresh(fresh = false) {
    const mine = ++building, u = urls(), link = (base) => base.replace(/\/+$/, '') + '/remote?c=' + code;
    const qr = (text) => QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    const wifi = { url: u.wifi, link: link(u.wifi), qr: await qr(link(u.wifi)) };
    const net = u.net && u.net !== u.wifi ? { url: u.net, link: link(u.net), qr: await qr(link(u.net)) } : null;
    if (mine !== building) return; // a newer one is on its way
    info = { wifi, net }; toHosts(fresh);
  }

  // A socket that asks to be a remote: true if it may. A phone with the code is paired and the code is spent.
  function admit(sock, params) {
    const k = params.get('k') || '', c = params.get('c') || '';
    if (k && keys.some((x) => same(x, k))) return true;
    if (c && same(c, code)) {
      const key = rand(24);
      keys.push(key); keys = keys.slice(-MAX_KEYS); save();
      code = rand(9);
      sock.newKey = key;
      return true;
    }
    return false;
  }
  // Once the socket is in the list.
  function hello(sock) {
    if (sock.role === 'host') { sock.rseq = ++seq; last = null; if (info) toHosts(); else refresh(); toPhones(); return; }
    if (sock.role !== 'remote') return;
    if (sock.newKey) { send(sock, { type: 'paired', k: sock.newKey }); sock.newKey = null; refresh(true); } else toHosts();
    send(sock, { type: 'rstate', host: hosts().length > 0, s: last });
  }
  function bye(sock) {
    if (sock.role === 'remote') { toHosts(); return; }
    if (sock.role !== 'host') return;
    last = null; const next = lead(); if (next) send(next, { type: 'rask' }); // another screen takes over: ask it where it is
    toPhones();
  }

  function hostMessage(m, sock) {
    if (m.type === 'rstate') { if (sock === lead()) { const { type, ...s } = m; last = s; toPhones(); } return true; }
    if (m.type === 'rnote') { for (const s of phones()) send(s, { type: 'rnote', text: String(m.text || '').slice(0, 120) }); return true; }
    if (m.type === 'remote') {
      if (m.act === 'forget') { keys = []; save(); code = rand(9); for (const s of phones()) s.ws.close(4003, 'unpaired'); refresh(); }
      return true;
    }
    return false;
  }
  const CMDS = new Set(['next', 'back', 'go', 'undo', 'skip']);
  function phoneMessage(sock, m) {
    if (m.type !== 'rc' || !CMDS.has(m.cmd)) return;
    const now = Date.now(); // no more than 20 presses a second
    if (now - (sock.rcAt || 0) < 50) return; sock.rcAt = now;
    const to = lead();
    if (!to) { send(sock, { type: 'rnote', text: 'The presenter screen is not open.' }); return; }
    const out = { type: 'rc', cmd: m.cmd };
    if (m.cmd === 'go') { out.index = Math.max(0, Math.min(9999, m.index | 0)); out.step = Math.max(0, Math.min(999, m.step | 0)); }
    send(to, out);
  }

  return { admit, hello, bye, hostMessage, phoneMessage, refresh };
}
