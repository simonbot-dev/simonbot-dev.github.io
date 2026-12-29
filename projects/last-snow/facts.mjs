// Everything a page says is worked out here, once, from the stored winters. No wording, no HTML.
import { F, sure, waits, dayAt, winterOf, offset, between, XMAS } from './snow.mjs';
const NUM = (r) => { const p = r.split(','), w = Object.fromEntries([...F, 'from'].map((k, i) => [k, p[i] === '' || p[i] === undefined ? null : Number(p[i])])); return w; };
export const median = (a) => { const s = a.filter((x) => x !== null).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

/** c = city from us.json or de.json, h = its history, n = its running winter, snowy = depth that makes a Christmas white,
 *  field = which first and last day counts as "it snowed" (US: a measurable amount, DE: snowfall was observed). */
export function facts(c, h, n, { a = 'first', b = 'last' } = {}) {
  let rows = [...h.w, ...n.w].map(NUM); const asOf = n.asOf, cur = rows.at(-1), y0 = cur.y;
  // The record starts with the first three well observed winters in a row; anything before is too patchy to use.
  const good = (w) => sure(w) || w.y === y0, i0 = rows.findIndex((w, i) => good(w) && rows[i + 1] && good(rows[i + 1]) && rows[i + 2] && good(rows[i + 2]) && rows[i + 2].y === w.y + 2);
  rows = rows.slice(Math.max(0, i0)); const start = rows[0].y, by = new Map(rows.map((w) => [w.y, w])), done = rows.filter((w) => w.y < y0), solid = done.filter(sure);
  const snow = [...rows].reverse().find((w) => w[b] !== null), flakes = [...rows].reverse().find((w) => w.lf !== null);
  const last = snow ? dayAt(snow.y, snow[b]) : null, lastFlakes = flakes ? dayAt(flakes.y, flakes.lf) : null;
  const events = [...h.d, ...n.d].filter((e) => winterOf(e[0]) >= start), all = h.n + n.d.length <= 70;
  const w = waits(rows, asOf, a, b), open = w.find((x) => x.open) || null, closed = w.filter((x) => !x.open).sort((x, y) => y.days - x.days);
  const recent = solid.filter((x) => x.y >= y0 - 30), today = offset(asOf);
  const risk = snow ? rows.filter((x) => x.y > snow.y).reduce((t, x) => t + x.risk, 0) + (a === 'first' ? snow.riskAfter : 0) : rows.reduce((t, x) => t + x.risk, 0);
  // Blocks of thirty winters, counted back from the last finished one
  const blocks = []; for (let to = y0 - 1; to - 29 >= start - 9; to -= 30) { const l = solid.filter((x) => x.y <= to && x.y > to - 30); if (l.length < 20) break; const withSnow = l.filter((x) => x[a] !== null); blocks.push({ from: Math.max(start, to - 29), to, n: l.length, snowy: withSnow.length, days: l.reduce((t, x) => t + x.days, 0) / l.length, total: l.reduce((t, x) => t + x.total, 0) / l.length, cover: l.reduce((t, x) => t + x.cover, 0) / l.length, frosts: l.reduce((t, x) => t + x.frosts, 0) / l.length }); }
  const firsts = recent.filter((x) => x[a] !== null).map((x) => x[a]), by1 = (l) => l.filter((x) => x[a] !== null && x[a] <= today).length;
  const tsolid = done.filter((x) => x.tknown >= 90), trecent = tsolid.filter((x) => x.y >= y0 - 30);
  // Some stations stopped reading the thermometer. Then the last frost they saw is not the last there was.
  let frost = [...rows].reverse().find((x) => x.thaw !== null) || null; const temps = rows.filter((x) => x.y >= Math.max(start + 1, frost?.y ?? y0 - 30)).every((x) => x.tknown >= 80); if (!temps) frost = null;
  // Before 1950 some observers only wrote down snow now and then, so a very late first snow from that time proves little.
  const latestFirst = solid.filter((x) => x[a] !== null && x.y >= 1950).sort((x, y) => y[a] - x[a])[0] || null;
  return { c, asOf, prelim: n.prelim, start, rows, by, cur, done, solid, years: solid.length, y0, last, lastFlakes, lastWinter: snow || null, wait: last ? between(last, asOf) : null,
    events, all, count: h.n + n.d.length, months: h.m, open, closed, rank: open ? closed.filter((x) => x.days >= open.days).length + 1 : null, waits: w, risk, blocks,
    recent, firstMedian: firsts.length >= recent.length / 2 ? median(firsts) : null, share: { by: by1(solid), of: solid.length, by30: by1(recent), of30: recent.length }, chance: recent.length ? recent.filter((x) => x[a] !== null).length / recent.length : null,
    latestFirst, temps, frost: frost ? dayAt(frost.y, frost.thaw) : null, frostNow: cur.froze === null || !temps ? null : dayAt(y0, cur.froze), freezeFirst: median(trecent.map((x) => x.froze)), freezeLast: median(trecent.map((x) => x.thaw)), freezeShare: trecent.length ? trecent.filter((x) => x.frosts > 0).length / trecent.length : null,
    parts: [...new Set(rows.map((x) => x.from))].map((i) => ({ i, id: c.parts[i][0], name: c.parts[i][1], km: c.parts[i][2], ys: rows.filter((x) => x.from === i).map((x) => x.y) })) };
}
/** White Christmases. white(row) says yes, no or null for unknown. */
export function xmas(f, white) {
  // Counting starts with the first winter in which the station wrote down snow on the ground; before that only bare Christmases would be known.
  const y1 = f.rows.find((w) => w.cover > 0)?.y ?? f.start, l = f.rows.filter((w) => w.y >= y1).map((w) => [w.y, white(w)]).filter(([y]) => f.asOf >= `${y}-12-26`), known = l.filter(([, v]) => v !== null), yes = known.filter(([, v]) => v).map(([y]) => y), y30 = known.filter(([y]) => y > f.y0 - 30);
  return { known: known.length, first: known[0]?.[0] ?? null, yes, last: yes.at(-1) ?? null, now: l.find(([y]) => y === f.y0)?.[1] ?? null, n30: y30.length, yes30: y30.filter(([, v]) => v).length, gaps: l.filter(([y, v]) => v === null && y > (yes.at(-1) ?? 0)).map(([y]) => y) };
}
export { XMAS };
