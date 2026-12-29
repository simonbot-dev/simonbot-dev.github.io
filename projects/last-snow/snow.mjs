// Turns daily weather readings into one short line per winter, the same way for both countries.
// A winter runs from 1 July to 30 June and is named after the year it starts in. Days are counted from 1 July (0) on.
const DAY = 864e5;
export const winterOf = (d) => Number(d.slice(0, 4)) - (d.slice(5, 7) < '07' ? 1 : 0);
export const offset = (d) => Math.round((Date.parse(d) - Date.UTC(winterOf(d), 6, 1)) / DAY);
export const dayAt = (y, o) => new Date(Date.UTC(y, 6, 1) + o * DAY).toISOString().slice(0, 10);
export const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
export const NOV1 = 123, XMAS = 177, MAR31 = (y) => offset(`${y + 1}-03-31`);

/** Names of the numbers in one stored line. Amounts and depths are in the country's own unit (US: tenths of an inch and inches, DE: cm). */
export const F = ['y', 'known', 'first', 'last', 'days', 'total', 'top', 'topDay', 'ff', 'lf', 'depth', 'depthDay', 'cover', 'firstCover', 'lastCover', 'x24', 'x25', 'x26', 'froze', 'thaw', 'frosts', 'tknown', 'risk', 'riskAfter', 'c25'];
export const unpack = (r) => Object.fromEntries(F.map((k, i) => [k, r[i] ?? null]));

/** One winter. get(o) returns a day {s, t, d, n, k} or undefined:
 *  s snowfall that counts (amount, or 1 where only the kind is known), t flakes of any kind, d snow on the ground at the morning reading,
 *  n lowest temperature in C, k true when we know whether it snowed, r true on a cold wet day without a snow reading. to = last day (offset) that can have readings. */
export function winter(y, get, { cover = 1, to = 365 } = {}) {
  const w = Object.fromEntries(F.map((k) => [k, null])); Object.assign(w, { y, days: 0, total: 0, cover: 0, frosts: 0, risk: 0, riskAfter: 0 });
  const end = Math.min(to, MAR31(y)); let known = 0, temps = 0;
  for (let o = 0; o <= Math.min(to, 365); o++) {
    const d = get(o); if (!d) continue;
    if (o >= NOV1 && o <= end) { if (d.k) known++; if (d.n != null) temps++; }
    if (d.r) { w.risk++; w.riskAfter++; }
    if (d.s > 0) { w.first ??= o; w.last = o; w.riskAfter = 0; w.days++; w.total += d.s; if (d.s > (w.top ?? 0)) { w.top = d.s; w.topDay = o; } }
    if (d.s > 0 || d.t) { w.ff ??= o; w.lf = o; }
    if (d.d != null) { if (d.d >= cover) { w.cover++; w.firstCover ??= o; w.lastCover = o; } if (d.d > (w.depth ?? 0)) { w.depth = d.d; w.depthDay = o; } }
    if (d.n != null && d.n <= 0) { w.frosts++; if (o < 200) w.froze ??= o; w.thaw = o; }
  }
  // thaw = last frost of the winter, froze = first frost of the winter (one after mid January is still the first if there was none before)
  if (w.froze === null && w.thaw !== null) for (let o = 200; o <= 365; o++) { const d = get(o); if (d?.n != null && d.n <= 0) { w.froze = o; break; } }
  const span = end - NOV1 + 1;
  w.known = span > 0 ? Math.round((100 * known) / span) : 100; w.tknown = span > 0 ? Math.round((100 * temps) / span) : 100;
  // Many warm places leave the depth empty when there is nothing to measure. Two weeks known to be free of snow count as zero.
  const bare = (o) => { for (let i = o - 14; i <= o; i++) { const d = get(i); if (!d?.k || d.s > 0 || d.d > 0) return null; } return 0; };
  [w.x24, w.x25, w.x26] = [XMAS - 1, XMAS, XMAS + 1].map((o) => (o <= to ? get(o)?.d ?? bare(o) : null));
  if (get(XMAS)?.s > 0) w.c25 = get(XMAS).s; // what fell on Christmas Day itself
  return w;
}
export const pack = (w) => { const r = F.map((k) => w[k]); while (r.at(-1) === null) r.pop(); return r; };

export const GOOD = 90; // a winter with fewer known days (percent of 1 November to 31 March) makes no claim that something did not happen
/** Can we say that no snow fell in this winter? Not when readings are missing on more than a few cold wet days. */
export const sure = (w) => w.known >= GOOD && (w.last !== null || w.risk <= 3);

/** Waiting times between two snowfalls that lie in different winters. A stretch with a badly observed winter in it is left out.
 *  rows: winters in order. Returns [{from, to, days, open}], the running one last with to = asOf. */
export function waits(rows, asOf, a = 'first', b = 'last') {
  const out = []; let from = null, solid = true, prev = null;
  for (const w of rows) {
    if (prev !== null && w.y !== prev + 1) solid = false;
    if (w[a] !== null) { if (from && solid) out.push({ from, to: dayAt(w.y, w[a]), days: between(from, dayAt(w.y, w[a])) }); from = dayAt(w.y, w[b]); solid = sure(w); }
    else if (!sure(w)) solid = false;
    prev = w.y;
  }
  if (from) out.push({ from, to: asOf, days: between(from, asOf), open: true, solid });
  return out;
}
