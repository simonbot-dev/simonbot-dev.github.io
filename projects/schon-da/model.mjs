// Turns the numbers into what the pages say: dates in words, comparisons, the state of today.
export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const when = (d, y = 2025) => new Date(Date.UTC(y, 0, Math.round(d)));
/** Day of the year in words. Days below 1 belong to December before. */
export const dm = (d, y) => { const x = when(d, y); return `${x.getUTCDate()}. ${MONTHS[x.getUTCMonth()]}`; };
export const dmy = (d, y) => { const x = when(d, y); return `${dm(d, y)} ${x.getUTCFullYear()}`; };
export const iso = (d, y) => when(d, y).toISOString().slice(0, 10);
export const month = (d) => when(d).getUTCMonth();
export const rough = (d) => { const x = when(d), t = x.getUTCDate(); return `${t <= 10 ? 'Anfang' : t <= 20 ? 'Mitte' : 'Ende'} ${MONTHS[x.getUTCMonth()]}`; };
const W = ['null', 'einen', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
export const tage = (n) => { n = Math.abs(Math.round(n)); return n === 1 ? 'einen Tag' : `${W[n] || n} Tage`; };
/** Negative = earlier. */
export const versus = (n) => (Math.abs(Math.round(n)) < 1 ? 'genau wie' : `${tage(n)} ${n < 0 ? 'früher als' : 'später als'}`);
export const inLand = (l) => (l === 'Saarland' ? 'im Saarland' : `in ${l}`);
export const nf = (n) => new Intl.NumberFormat('de-DE').format(n);
/** 2,5 with a comma, one digit at most. */
export const komma = (n) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(n);

// The colours of the year, taken from the plants that open nature's ten seasons.
const RAMP = [[-20, '#7d90a6'], [15, '#93a08a'], [36, '#b9a53a'], [78, '#e3bd1c'], [118, '#e58fa6'], [144, '#8fb05a'], [166, '#4f9a57'], [212, '#c9992f'], [230, '#7a4a86'], [261, '#a8672c'], [294, '#c2521f'], [313, '#8a5d49'], [345, '#7d90a6'], [380, '#93a08a']];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function colour(d) { let i = 1; while (i < RAMP.length - 1 && RAMP[i][0] < d) i++; const [a, ca] = RAMP[i - 1], [b, cb] = RAMP[i], t = Math.max(0, Math.min(1, (d - a) / (b - a))), A = rgb(ca), B = rgb(cb); return `#${A.map((x, j) => Math.round(x + (B[j] - x) * t).toString(16).padStart(2, '0')).join('')}`; }

/** Where are we in the season of a plant? state: laeuft | vorbei | kommt. */
export function state(e, now, today) {
  const d = e.daily, c = now?.events?.[e.slug], doy = (y) => Math.round((Date.parse(today) - Date.UTC(y, 0, 1)) / 864e5) + 1, Y = Number(today.slice(0, 4));
  const lastYear = e.years.at(-1), book = (y) => (lastYear && lastYear[0] === y - 1 ? { mid: Math.round(lastYear[1]), diff: lastYear[1] - e.recent, y: lastYear[0], n: lastYear[2] } : null); // from the yearly books
  if (d && c) {
    const t = doy(c.y), at = (x) => { const i = x - d.from; return i < 0 ? 0 : (d.share[Math.min(i, d.share.length - 1)] || 0) / 1000; }, usual = Math.round(at(c.last === null ? t : Math.max(c.last, t - 3)) * d.expect), part = c.n / d.expect;
    if (c.n > 0 && t < e.late + 12 && part < 0.93) return { s: 'laeuft', y: c.y, n: c.n, expect: Math.max(d.expect, c.n), usual, part, mid: c.mid, last: c.last, first: c.first, diff: c.mid === null ? null : c.mid - midUsual(d, e), past: book(c.y) };
    if (c.n > 0 && c.mid !== null) return { s: 'vorbei', y: c.y, mid: c.mid, diff: c.mid - midUsual(d, e), n: c.n, next: c.y + 1 };
    if (t <= e.late + 12) return { s: 'kommt', y: c.y, days: Math.round(e.recent - t), usual, past: book(c.y) };
  }
  let y = Y; if (doy(Y) > e.late + 12) y = Y + 1; const days = Math.round((Date.UTC(y, 0, 1) - Date.parse(today)) / 864e5 + e.recent - 1);
  const past = book(y);
  if (days < 21 || (doy(y) >= e.early - 5)) return { s: 'zeit', y, days, past };
  return { s: 'kommt', y, days, past };
}
/** The usual middle in the network of daily reporters, which is not quite the one of the yearly books. */
export function midUsual(d, e) { const i = d.share.findIndex((x) => x >= 500); return i < 0 ? e.recent : d.from + i; }

/** Moving mean of ten years, where at least seven are there. */
export const running = (years) => years.map(([y]) => { const v = years.filter(([a]) => a > y - 10 && a <= y).map((x) => x[1]); return v.length >= 7 ? [y, v.reduce((a, b) => a + b, 0) / v.length] : null; }).filter(Boolean);
export const extremes = (years) => { const s = [...years].sort((a, b) => a[1] - b[1]); return { early: s[0], late: s.at(-1) }; };
