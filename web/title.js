// The show's name, cut into the lines the logo is drawn in: "Are You Smarter Than an AI?" gives
// "Are You Smarter" / "Than an" / "AI?". The name itself is "title" in the questions file.
export function splitTitle(title) {
  const m = /^(.*?)\s+(than(?:\s+an?)?)\s+(.+)$/i.exec(title || ''); if (m) return { top: m[1], than: m[2], who: m[3] };
  const w = (title || '').trim().split(/\s+/); return { top: w.slice(0, -1).join(' '), than: '', who: w[w.length - 1] || '' };
}
